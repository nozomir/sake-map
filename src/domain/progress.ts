import { PREFECTURES, REGIONS, type Region } from './prefecture'
import type { Visit } from './visit'

export type PrefectureProgress = { visited: number; wishlist: number }
export type RegionProgress = { region: Region; conquered: number; total: number }

export type Progress = {
  byPrefecture: Map<string, PrefectureProgress>
  regions: RegionProgress[]
  conquered: number
  total: number
  breweries: number
}

/** 1蔵でも訪れた都道府県を「制覇」と数える。同じ県の同名の蔵は、再訪とみなして1蔵と数える */
export const calculateProgress = (visits: Visit[]): Progress => {
  const names = new Map(
    PREFECTURES.map((p) => [p.id, { visited: new Set<string>(), wishlist: new Set<string>() }]),
  )
  for (const visit of visits) {
    if (!visit.deleted) names.get(visit.prefectureId)?.[visit.status].add(visit.brewery)
  }

  const byPrefecture = new Map(
    [...names].map(([id, n]) => [id, { visited: n.visited.size, wishlist: n.wishlist.size }]),
  )
  const isConquered = (id: string) => (byPrefecture.get(id)?.visited ?? 0) > 0

  const regions = REGIONS.map((region) => {
    const members = PREFECTURES.filter((p) => p.region === region)
    return {
      region,
      conquered: members.filter((p) => isConquered(p.id)).length,
      total: members.length,
    }
  })

  return {
    byPrefecture,
    regions,
    conquered: regions.reduce((sum, r) => sum + r.conquered, 0),
    total: PREFECTURES.length,
    breweries: [...byPrefecture.values()].reduce((sum, p) => sum + p.visited, 0),
  }
}
