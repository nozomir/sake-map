import { useCallback, useEffect, useRef, useState } from 'react'
import { mergeVisits, serialize, type Visit } from './domain/visit'
import { syncVisits, verifyRepository, type SyncConfig } from './storage/githubStore'
import { addPhotos, uploadPendingPhotos, type NewPhoto } from './storage/photoStore'
import {
  loadSyncConfig,
  loadVisits,
  saveSyncConfig,
  saveVisits,
  VISITS_KEY,
} from './storage/localStore'

export type SyncState =
  | { kind: 'off' }
  | { kind: 'syncing' }
  | { kind: 'synced'; at: Date }
  | { kind: 'error'; message: string }

const messageOf = (error: unknown): string =>
  error instanceof TypeError
    ? 'GitHub に接続できません。オンラインになると同期します'
    : error instanceof Error
      ? error.message
      : String(error)

export const useVisits = () => {
  const [visits, setVisits] = useState(loadVisits)
  const [config, setConfig] = useState(loadSyncConfig)
  const [syncState, setSyncState] = useState<SyncState>({ kind: config ? 'syncing' : 'off' })
  const running = useRef(false)
  const requested = useRef(false)

  /** 別のタブの変更を消さないよう、必ず保存済みの記録と統合して書き込む */
  const store = useCallback((changes: Visit[]): Visit[] => {
    const merged = mergeVisits(loadVisits(), changes)
    saveVisits(merged)
    setVisits(merged)
    return merged
  }, [])

  const sync = useCallback(async () => {
    requested.current = true
    if (running.current) return // 実行中の同期が、終わったあとにもう一度回る
    running.current = true
    try {
      while (requested.current) {
        requested.current = false
        const current = loadSyncConfig()
        if (!current) {
          setSyncState({ kind: 'off' })
          break
        }
        setSyncState({ kind: 'syncing' })
        try {
          const synced = store(await syncVisits(current, loadVisits()))
          // 写真は時間がかかるため、文字の記録を先に届ける
          await uploadPendingPhotos(current, synced.flatMap((v) => v.photos))
          setSyncState(loadSyncConfig() ? { kind: 'synced', at: new Date() } : { kind: 'off' })
        } catch (error) {
          setSyncState({ kind: 'error', message: messageOf(error) })
        }
      }
    } finally {
      running.current = false
    }
  }, [store])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void sync()
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === VISITS_KEY) setVisits(loadVisits())
    }
    const onOnline = () => void sync()
    void sync()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('storage', onStorage)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('online', onOnline)
    }
  }, [sync])

  const save = useCallback(
    async (changes: Visit[], photos: NewPhoto[] = []) => {
      await addPhotos(photos)
      store(changes)
      void sync()
    },
    [store, sync],
  )

  const connect = useCallback(
    async (next: SyncConfig) => {
      try {
        await verifyRepository(next)
      } catch (error) {
        throw new Error(messageOf(error))
      }
      saveSyncConfig(next)
      setConfig(next)
      void sync()
    },
    [sync],
  )

  const disconnect = useCallback(() => {
    saveSyncConfig(null)
    setConfig(null)
    setSyncState({ kind: 'off' })
  }, [])

  const exportJson = useCallback(() => serialize(loadVisits()), [])

  return { visits, save, repository: config?.repository, syncState, sync, connect, disconnect, exportJson }
}
