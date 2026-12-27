import { downloadPhoto, uploadPhoto, type SyncConfig } from './githubStore'
import { loadSyncConfig } from './localStore'

export type NewPhoto = { id: string; blob: Blob }

/** pending は GitHub への送信待ち。送信後も、次から早く表示するため端末に残す */
type StoredPhoto = NewPhoto & { pending: boolean }

const STORE = 'photos'

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open('sake-map', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const run = async <T>(
  mode: IDBTransactionMode,
  operate: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> => {
  const database = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode)
      const request = operate(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request?.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

const put = (photos: StoredPhoto[]) =>
  run('readwrite', (store) => {
    for (const photo of photos) store.put(photo)
  })

const find = (id: string) =>
  run<StoredPhoto | undefined>('readonly', (store) => store.get(id))

export const addPhotos = async (photos: NewPhoto[]): Promise<void> => {
  if (photos.length > 0) await put(photos.map((photo) => ({ ...photo, pending: true })))
}

/** 記録で使われている送信待ちの写真を、1枚ずつ GitHub へ送る */
export const uploadPendingPhotos = async (config: SyncConfig, usedIds: string[]): Promise<void> => {
  const used = new Set(usedIds)
  const keys = (await run<IDBValidKey[]>('readonly', (store) => store.getAllKeys())) ?? []
  for (const key of keys) {
    if (!used.has(String(key))) continue
    const photo = await find(String(key))
    if (!photo?.pending) continue
    await uploadPhoto(config, photo.id, photo.blob)
    await put([{ ...photo, pending: false }])
  }
}

export const loadPhoto = async (id: string): Promise<Blob> => {
  const stored = await find(id)
  if (stored) return stored.blob
  const config = loadSyncConfig()
  if (!config) throw new Error('GitHub と同期すると表示できます')
  const blob = await downloadPhoto(config, id)
  // 端末に残せなくても（容量不足など）、表示はできる
  await put([{ id, blob, pending: false }]).catch(() => undefined)
  return blob
}
