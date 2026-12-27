const MAX_EDGE = 1600
const TARGET_BYTES = 400_000
const QUALITIES = [0.8, 0.65, 0.5]

const toJpeg = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('写真を変換できませんでした'))),
      'image/jpeg',
      quality,
    ),
  )

/** 縮小した JPEG を作る。描き直すため、撮影場所などの埋め込み情報は残らない */
export const resizePhoto = async (file: File): Promise<Blob> => {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode().catch(() => {
      throw new Error(`「${file.name}」は読み込めない形式です`)
    })
    const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('写真を変換できませんでした')
    context.fillStyle = '#fff' // 透明な部分が黒くならないようにする
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    let blob = await toJpeg(canvas, QUALITIES[0]!)
    for (const quality of QUALITIES.slice(1)) {
      if (blob.size <= TARGET_BYTES) break
      blob = await toJpeg(canvas, quality)
    }
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}
