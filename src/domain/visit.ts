import { findPrefecture } from './prefecture'

export type VisitStatus = 'visited' | 'wishlist'

export type Visit = {
  id: string
  prefectureId: string
  brewery: string
  status: VisitStatus
  /** YYYY-MM-DD。不明なときと「行きたい」のときは空文字 */
  visitedOn: string
  sake: string
  memo: string
  /** ISO 8601。端末間の同期で新しい方を残すために使う */
  updatedAt: string
  /** 削除を他の端末へ伝えるため、記録は消さずに印を付ける */
  deleted: boolean
}

export type VisitInput = Pick<
  Visit,
  'prefectureId' | 'brewery' | 'status' | 'visitedOn' | 'sake' | 'memo'
>

const normalize = (input: VisitInput): VisitInput => ({
  prefectureId: input.prefectureId,
  brewery: input.brewery.trim(),
  status: input.status,
  visitedOn: input.status === 'visited' ? input.visitedOn : '',
  sake: input.sake.trim(),
  memo: input.memo.trim(),
})

export const createVisit = (input: VisitInput, now = new Date()): Visit => ({
  id: crypto.randomUUID(),
  ...normalize(input),
  updatedAt: now.toISOString(),
  deleted: false,
})

export const updateVisit = (visit: Visit, input: VisitInput, now = new Date()): Visit => ({
  ...visit,
  ...normalize(input),
  updatedAt: now.toISOString(),
})

/** 削除の印だけを残し、書いた内容は消す */
export const deleteVisit = (visit: Visit, now = new Date()): Visit => ({
  ...visit,
  brewery: '',
  visitedOn: '',
  sake: '',
  memo: '',
  updatedAt: now.toISOString(),
  deleted: true,
})

const isNewer = (a: Visit, b: Visit): boolean =>
  a.updatedAt === b.updatedAt
    ? serialize([a]) > serialize([b]) // 同時刻でも、どの端末でも同じ結果になるようにする
    : a.updatedAt > b.updatedAt

/** 同じ id は更新が新しい方を残す。引数の順序によらず結果は同じ */
export const mergeVisits = (a: Visit[], b: Visit[]): Visit[] => {
  const merged = new Map<string, Visit>()
  for (const visit of [...a, ...b]) {
    const current = merged.get(visit.id)
    if (!current || isNewer(visit, current)) merged.set(visit.id, visit)
  }
  return [...merged.values()].sort((x, y) => (x.id < y.id ? -1 : 1))
}

export const serialize = (visits: Visit[]): string =>
  JSON.stringify({ version: 1, visits }, null, 2)

const parseVisit = (value: unknown): Visit => {
  const v = (value ?? {}) as Record<string, unknown>
  const text = (key: string): string => {
    const field = v[key]
    if (typeof field !== 'string') throw new Error(`記録の ${key} が正しくありません`)
    return field
  }
  const status = text('status')
  if (status !== 'visited' && status !== 'wishlist') {
    throw new Error('記録の status が正しくありません')
  }
  const prefectureId = text('prefectureId')
  if (!findPrefecture(prefectureId)) throw new Error(`不明な都道府県です: ${prefectureId}`)
  const updatedAt = new Date(text('updatedAt'))
  if (Number.isNaN(updatedAt.getTime())) throw new Error('記録の updatedAt が正しくありません')

  return {
    id: text('id'),
    prefectureId,
    brewery: text('brewery'),
    status,
    visitedOn: text('visitedOn'),
    sake: text('sake'),
    memo: text('memo'),
    updatedAt: updatedAt.toISOString(),
    deleted: v.deleted === true,
  }
}

export const deserialize = (json: string): Visit[] => {
  const data = JSON.parse(json) as { version?: unknown; visits?: unknown } | null
  if (data?.version !== 1 || !Array.isArray(data.visits)) {
    throw new Error('酒蔵制覇マップのデータではありません')
  }
  return data.visits.map(parseVisit)
}
