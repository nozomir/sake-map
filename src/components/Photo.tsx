import { useEffect, useRef, useState } from 'react'
import { loadPhoto } from '../storage/photoStore'

type Props = {
  id: string
  /** まだ保存していない写真。省略すると保存先から読み込む */
  blob?: Blob
  alt: string
}

/** 小さく表示し、押すと拡大する */
export const Photo = ({ id, blob, alt }: Props) => {
  const [url, setUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let active = true
    let created: string | undefined
    setFailed(false)
    const load = blob ? Promise.resolve(blob) : loadPhoto(id)
    load
      .then((loaded) => {
        if (!active) return
        created = URL.createObjectURL(loaded)
        setUrl(created)
      })
      .catch(() => active && setFailed(true))
    return () => {
      active = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [id, blob, attempt])

  if (failed) {
    return (
      <button type="button" className="photo missing" onClick={() => setAttempt(attempt + 1)}>
        未取得
        <br />
        再読み込み
      </button>
    )
  }
  if (!url) return <span className="photo" role="img" aria-label="写真を読み込み中" />
  return (
    <>
      <button type="button" className="photo" onClick={() => dialog.current?.showModal()}>
        <img src={url} alt={alt} />
      </button>
      <dialog
        ref={dialog}
        className="viewer"
        aria-label={alt}
        onClick={() => dialog.current?.close()}
      >
        <img src={url} alt={alt} />
        <button type="button">閉じる</button>
      </dialog>
    </>
  )
}
