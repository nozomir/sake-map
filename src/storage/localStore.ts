import { deserialize, serialize, type Visit } from '../domain/visit'
import type { SyncConfig } from './githubStore'

export const VISITS_KEY = 'sake-map.visits'
const CONFIG_KEY = 'sake-map.sync'

export const loadVisits = (): Visit[] => {
  const json = localStorage.getItem(VISITS_KEY)
  if (!json) return []
  try {
    return deserialize(json)
  } catch (error) {
    // 次の保存で上書きして失わないよう、読めなかったデータを退避する
    localStorage.setItem(`${VISITS_KEY}.broken`, json)
    console.error('保存データを読み込めませんでした', error)
    return []
  }
}

export const saveVisits = (visits: Visit[]): void =>
  localStorage.setItem(VISITS_KEY, serialize(visits))

export const loadSyncConfig = (): SyncConfig | null => {
  try {
    return JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null') as SyncConfig | null
  } catch {
    return null
  }
}

export const saveSyncConfig = (config: SyncConfig | null): void => {
  if (config) localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
  else localStorage.removeItem(CONFIG_KEY)
}
