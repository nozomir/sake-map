import japan from '@svg-maps/japan'

/** 元データでは奄美群島が沖縄県に入っている。この y 座標より北の島を鹿児島県へ移す */
const AMAMI_SOUTH_END = 450

type Island = { y: number; path: string }

/** 1つのパスを島ごとに分け、単独でも描けるよう始点を絶対座標に直す */
const splitIslands = (path: string): Island[] => {
  let x = 0
  let y = 0
  return path
    .split(/(?=m)/)
    .filter((part) => part.trim())
    .map((part) => {
      const match = /^m\s*(-?[\d.]+)[,\s]+(-?[\d.]+)\s+(?=[-\d.])/.exec(part)
      if (!match) throw new Error('地図データの形式が想定と異なります')
      // z のあとの相対移動は、直前の島の始点が基準になる
      x += Number(match[1])
      y += Number(match[2])
      return { y, path: `M ${x},${y} l ${part.slice(match[0].length).trim()}` }
    })
}

const shapes = new Map(japan.locations.map((l) => [l.id, l.path]))
const islands = splitIslands(shapes.get('okinawa') ?? '')
const join = (list: Island[]) => list.map((i) => i.path).join(' ')

export const amami = islands.filter((i) => i.y < AMAMI_SOUTH_END)
shapes.set('kagoshima', `${shapes.get('kagoshima')} ${join(amami)}`)
shapes.set('okinawa', join(islands.filter((i) => i.y >= AMAMI_SOUTH_END)))

export const VIEW_BOX = japan.viewBox
export const PREFECTURE_SHAPES: ReadonlyMap<string, string> = shapes
