import { describe, expect, it } from 'vitest'
import { amami, PREFECTURE_SHAPES } from './japanShapes'
import { PREFECTURES } from './prefecture'
import { calculateProgress } from './progress'
import {
  createVisit,
  deleteVisit,
  deserialize,
  mergeVisits,
  serialize,
  updateVisit,
  type VisitInput,
} from './visit'

const input = (changes: Partial<VisitInput> = {}): VisitInput => ({
  prefectureId: 'niigata',
  brewery: 'テスト酒造',
  status: 'visited',
  visitedOn: '2026-12-01',
  sake: '',
  memo: '',
  photos: [],
  ...changes,
})
const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute))

describe('都道府県', () => {
  it('47件あり、地図データの id と過不足なく一致する', () => {
    expect(PREFECTURES).toHaveLength(47)
    expect(PREFECTURES.map((p) => p.id).sort()).toEqual([...PREFECTURE_SHAPES.keys()].sort())
  })

  it('奄美群島の5島を鹿児島県に含める', () => {
    expect(amami).toHaveLength(5)
    for (const { path } of amami) {
      expect(PREFECTURE_SHAPES.get('kagoshima')).toContain(path)
      expect(PREFECTURE_SHAPES.get('okinawa')).not.toContain(path)
    }
  })
})

describe('進み具合', () => {
  it('「行きたい」と削除済みは制覇に数えない', () => {
    const progress = calculateProgress([
      createVisit(input()),
      createVisit(input({ prefectureId: 'akita', status: 'wishlist' })),
      deleteVisit(createVisit(input({ prefectureId: 'kyoto' }))),
    ])
    expect(progress.conquered).toBe(1)
    expect(progress.byPrefecture.get('akita')).toEqual({ visited: 0, wishlist: 1 })
  })

  it('同じ蔵の再訪は1蔵と数える', () => {
    const progress = calculateProgress([
      createVisit(input()),
      createVisit(input({ visitedOn: '2026-12-20' })),
      createVisit(input({ brewery: '別の酒造' })),
    ])
    expect(progress.breweries).toBe(2)
  })
})

describe('記録の統合', () => {
  it('順序によらず、新しい方を残す', () => {
    const old = createVisit(input(), at(0))
    const updated = updateVisit(old, input({ memo: '更新' }), at(1))
    expect(mergeVisits([old], [updated])).toEqual([updated])
    expect(mergeVisits([updated], [old])).toEqual([updated])
  })

  it('削除した記録は、古い端末のデータと統合しても復活しない', () => {
    const visit = createVisit(input(), at(0))
    const deleted = deleteVisit(visit, at(1))
    expect(mergeVisits([deleted], [visit])).toEqual([deleted])
  })

  it('同時刻の更新でも、順序によらず同じ結果になる', () => {
    const base = createVisit(input(), at(0))
    const a = updateVisit(base, input({ memo: 'a' }), at(1))
    const b = updateVisit(base, input({ memo: 'b' }), at(1))
    expect(mergeVisits([a], [b])).toEqual(mergeVisits([b], [a]))
  })
})

describe('データの読み書き', () => {
  it('書き出した内容をそのまま読み込める', () => {
    const visits = [createVisit(input({ memo: '日本酒🍶\n2行目' }))]
    expect(deserialize(serialize(visits))).toEqual(visits)
  })

  it('写真がなかった version 1 のデータも読み込める', () => {
    const visit = createVisit(input())
    const { photos: _, ...old } = visit
    expect(deserialize(JSON.stringify({ version: 1, visits: [old] }))).toEqual([visit])
  })

  it('写真を加えたデータは、version 1 しか知らない古い画面が読めない番号で書き出す', () => {
    expect(JSON.parse(serialize([])).version).toBe(2)
  })

  it('写真の id に、別のパスを指す文字列を許さない', () => {
    const visit = { ...createVisit(input()), photos: ['../visits'] }
    expect(() => deserialize(serialize([visit]))).toThrow('photos')
  })

  it.each(['{}', 'null', '{"version":1,"visits":[{}]}', 'こわれたJSON'])(
    '不正なデータはエラーにする: %s',
    (json) => expect(() => deserialize(json)).toThrow(),
  )
})
