import { deserialize, mergeVisits, serialize, type Visit } from '../domain/visit'

export type SyncConfig = { repository: string; token: string }

const FILE = 'visits.json'
const MAX_ATTEMPTS = 3

const encodeBase64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

const decodeBase64 = (base64: string): string =>
  new TextDecoder().decode(
    Uint8Array.from(atob(base64.replace(/\s/g, '')), (c) => c.charCodeAt(0)),
  )

const request = (
  config: SyncConfig,
  path: string,
  init: RequestInit = {},
  accept = 'application/vnd.github+json',
): Promise<Response> =>
  fetch(`https://api.github.com/repos/${config.repository}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: accept,
      Authorization: `Bearer ${config.token}`,
    },
  })

const toError = (status: number): Error => {
  if (status === 401) return new Error('トークンが無効か、期限切れです')
  if (status === 403) return new Error('トークンに Contents の書き込み権限がないか、利用上限に達しました')
  if (status === 404) return new Error('リポジトリが見つかりません。名前とトークンの対象を確認してください')
  return new Error(`GitHub との通信に失敗しました（${status}）`)
}

/** 接続の設定時に呼ぶ。訪問記録が公開されないよう、非公開リポジトリだけを受け付ける */
export const verifyRepository = async (config: SyncConfig): Promise<void> => {
  if (!/^[\w.-]+\/[\w.-]+$/.test(config.repository)) {
    throw new Error('リポジトリは「ユーザー名/リポジトリ名」の形で入力してください')
  }
  const response = await request(config, '')
  if (!response.ok) throw toError(response.status)
  const { private: isPrivate } = (await response.json()) as { private: boolean }
  if (!isPrivate) {
    throw new Error('公開リポジトリです。訪問記録が公開されるため、非公開のリポジトリを指定してください')
  }
}

const read = async (config: SyncConfig): Promise<{ visits: Visit[]; sha?: string }> => {
  const response = await request(config, `/contents/${FILE}`)
  // まだファイルがない。リポジトリ自体が見えない場合は、続く書き込みが 404 になる
  if (response.status === 404) return { visits: [] }
  if (!response.ok) throw toError(response.status)
  const file = (await response.json()) as { sha: string; content: string; encoding: string }
  // 1MB を超えると API は中身を返さない。空とみなして上書きしないよう止める
  if (file.encoding !== 'base64') throw new Error('GitHub 上のデータが大きすぎて読み込めません')
  return { visits: deserialize(decodeBase64(file.content)), sha: file.sha }
}

/** 手元と GitHub の記録を統合し、差があれば GitHub に書き込む。統合した結果を返す */
export const syncVisits = async (config: SyncConfig, local: Visit[]): Promise<Visit[]> => {
  for (let attempt = 1; ; attempt++) {
    const remote = await read(config)
    const merged = mergeVisits(local, remote.visits)
    if (serialize(merged) === serialize(mergeVisits(remote.visits, []))) return merged

    const response = await request(config, `/contents/${FILE}`, {
      method: 'PUT',
      body: JSON.stringify({
        message: '訪問記録を更新',
        content: encodeBase64(new TextEncoder().encode(serialize(merged))),
        sha: remote.sha,
      }),
    })
    if (response.ok) return merged
    // 読んでから書くまでに別の端末が更新した場合は、読み直してやり直す
    const conflicted = response.status === 409 || response.status === 422
    if (!conflicted || attempt >= MAX_ATTEMPTS) throw toError(response.status)
  }
}

const photoPath = (id: string): string => `/contents/photos/${id}.jpg`

export const uploadPhoto = async (config: SyncConfig, id: string, blob: Blob): Promise<void> => {
  const body = JSON.stringify({
    message: '写真を追加',
    content: encodeBase64(new Uint8Array(await blob.arrayBuffer())),
  })
  for (let attempt = 1; ; attempt++) {
    const response = await request(config, photoPath(id), { method: 'PUT', body })
    if (response.ok) return
    // 送信できたのに応答を受け取れなかった場合、再送すると「既にある」という 422 になる
    if (response.status === 422 && (await request(config, photoPath(id))).ok) return
    // 409 は別の端末の書き込みと重なったとき
    if (response.status !== 409 || attempt >= MAX_ATTEMPTS) throw toError(response.status)
  }
}

export const downloadPhoto = async (config: SyncConfig, id: string): Promise<Blob> => {
  const response = await request(config, photoPath(id), {}, 'application/vnd.github.raw+json')
  if (!response.ok) throw toError(response.status)
  return new Blob([await response.arrayBuffer()], { type: 'image/jpeg' })
}
