import { useState, type ChangeEvent, type FormEvent } from 'react'
import { deserialize, type Visit } from '../domain/visit'
import type { SyncConfig } from '../storage/githubStore'
import type { SyncState } from '../useVisits'

type Props = {
  repository?: string
  syncState: SyncState
  onSync: () => void
  onConnect: (config: SyncConfig) => Promise<void>
  onDisconnect: () => void
  onImport: (visits: Visit[]) => void
  exportJson: () => string
  onClose: () => void
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

export const Settings = (props: Props) => {
  const { repository, syncState, onSync, onConnect, onDisconnect, onImport, exportJson } = props
  const [form, setForm] = useState<SyncConfig>({ repository: '', token: '' })
  const [connecting, setConnecting] = useState(false)
  const [syncError, setSyncError] = useState('')
  const [fileMessage, setFileMessage] = useState('')

  const connect = async (event: FormEvent) => {
    event.preventDefault()
    setConnecting(true)
    setSyncError('')
    try {
      await onConnect({ repository: form.repository.trim(), token: form.token.trim() })
      setForm({ repository: '', token: '' })
    } catch (error) {
      setSyncError(errorMessage(error))
    } finally {
      setConnecting(false)
    }
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'sake-map.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    try {
      onImport(deserialize(await file.text()))
      setFileMessage('読み込んで、今ある記録と統合しました。')
    } catch (error) {
      setFileMessage(`読み込めませんでした: ${errorMessage(error)}`)
    } finally {
      input.value = ''
    }
  }

  return (
    <section>
      <button type="button" className="back" onClick={props.onClose}>
        ← 一覧に戻る
      </button>
      <h2>設定</h2>

      <h3>GitHub と同期</h3>
      {repository ? (
        <div className="card">
          <p>
            <b>{repository}</b> と同期しています。
          </p>
          {syncState.kind === 'error' && <p className="error">{syncState.message}</p>}
          <div className="actions">
            <button type="button" onClick={onSync} disabled={syncState.kind === 'syncing'}>
              今すぐ同期
            </button>
            <button type="button" onClick={onDisconnect}>
              接続を解除
            </button>
          </div>
        </div>
      ) : (
        <form className="card form" onSubmit={connect}>
          <p className="hint">
            記録はこの端末のブラウザに保存されています。非公開の GitHub
            リポジトリにつなぐと、スマホと PC で同じ記録を使えます。
          </p>
          <label>
            リポジトリ
            <input
              required
              placeholder="ユーザー名/sake-map-data"
              autoCapitalize="none"
              value={form.repository}
              onChange={(e) => setForm({ ...form, repository: e.target.value })}
            />
          </label>
          <label>
            アクセストークン
            <input
              required
              type="password"
              autoComplete="off"
              value={form.token}
              onChange={(e) => setForm({ ...form, token: e.target.value })}
            />
          </label>
          <p className="hint">
            トークンはこの端末に保存されます。共用の端末では設定しないでください。対象はデータ用リポジトリ
            1つ、権限は Contents の読み書きだけにします。
          </p>
          {syncError && (
            <p className="error" role="alert">
              {syncError}
            </p>
          )}
          <div className="actions">
            <button type="submit" className="primary" disabled={connecting}>
              {connecting ? '確認中…' : '接続する'}
            </button>
          </div>
        </form>
      )}

      <h3>ファイルでバックアップ</h3>
      <div className="card">
        <div className="actions">
          <button type="button" onClick={download}>
            書き出す
          </button>
          <label className="button">
            読み込む
            <input
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              onChange={importFile}
            />
          </label>
        </div>
        {fileMessage && <p role="status">{fileMessage}</p>}
      </div>
    </section>
  )
}
