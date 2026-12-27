import { useState, type ChangeEvent, type FormEvent } from 'react'
import { MAX_PHOTOS, type Visit, type VisitInput } from '../domain/visit'
import { resizePhoto } from '../resizePhoto'
import type { NewPhoto } from '../storage/photoStore'
import { Photo } from './Photo'

type Props = {
  prefectureId: string
  visit?: Visit
  /** GitHub と同期していないと、写真はブラウザごと消えるおそれがあるため追加させない */
  canAddPhotos: boolean
  onSubmit: (input: VisitInput, newPhotos: NewPhoto[]) => Promise<void>
  onCancel: () => void
}

const today = (): string => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const VisitForm = ({ prefectureId, visit, canAddPhotos, onSubmit, onCancel }: Props) => {
  const [input, setInput] = useState<VisitInput>({
    prefectureId,
    brewery: visit?.brewery ?? '',
    status: visit?.status ?? 'visited',
    visitedOn: visit?.visitedOn ?? today(),
    sake: visit?.sake ?? '',
    memo: visit?.memo ?? '',
    photos: visit?.photos ?? [],
  })
  const [newPhotos, setNewPhotos] = useState<NewPhoto[]>([])
  const [busy, setBusy] = useState<'photo' | 'save' | null>(null)
  const [error, setError] = useState('')
  const change = (changes: Partial<VisitInput>) => setInput((current) => ({ ...current, ...changes }))

  const addPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    const room = MAX_PHOTOS - input.photos.length
    setBusy('photo')
    setError(files.length > room ? `写真は1つの記録に${MAX_PHOTOS}枚までです` : '')
    for (const file of files.slice(0, room)) {
      try {
        const photo = { id: crypto.randomUUID(), blob: await resizePhoto(file) }
        setNewPhotos((current) => [...current, photo])
        setInput((current) => ({ ...current, photos: [...current.photos, photo.id] }))
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    }
    setBusy(null)
  }

  const removePhoto = (id: string) => {
    setNewPhotos((current) => current.filter((p) => p.id !== id))
    setInput((current) => ({ ...current, photos: current.photos.filter((p) => p !== id) }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !input.brewery.trim()) return
    setBusy('save')
    try {
      await onSubmit(input, newPhotos)
    } catch {
      setError('保存できませんでした。端末の空き容量を確認してください')
      setBusy(null)
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <fieldset className="segmented">
        <legend className="visually-hidden">状態</legend>
        {(['visited', 'wishlist'] as const).map((status) => (
          <label key={status}>
            <input
              type="radio"
              name="status"
              checked={input.status === status}
              onChange={() =>
                change({
                  status,
                  visitedOn: status === 'visited' ? input.visitedOn || today() : input.visitedOn,
                })
              }
            />
            <span>{status === 'visited' ? '行った' : '行きたい'}</span>
          </label>
        ))}
      </fieldset>
      <label>
        酒蔵の名前
        <input
          required
          pattern=".*\S.*"
          title="酒蔵の名前を入力してください"
          autoFocus
          value={input.brewery}
          onChange={(e) => change({ brewery: e.target.value })}
        />
      </label>
      {input.status === 'visited' && (
        <label>
          訪れた日
          <input
            type="date"
            value={input.visitedOn}
            onChange={(e) => change({ visitedOn: e.target.value })}
          />
        </label>
      )}
      <label>
        銘柄
        <input value={input.sake} onChange={(e) => change({ sake: e.target.value })} />
      </label>
      <label>
        メモ
        <textarea rows={3} value={input.memo} onChange={(e) => change({ memo: e.target.value })} />
      </label>
      <div className="photo-field">
        <span>
          写真（{input.photos.length} / {MAX_PHOTOS}）
        </span>
        {input.photos.length > 0 && (
          <ul className="photos">
            {input.photos.map((id, i) => (
              <li key={id}>
                <Photo id={id} blob={newPhotos.find((p) => p.id === id)?.blob} alt={`写真${i + 1}`} />
                <button type="button" onClick={() => removePhoto(id)} aria-label={`写真${i + 1}を外す`}>
                  外す
                </button>
              </li>
            ))}
          </ul>
        )}
        {!canAddPhotos ? (
          <p className="hint">「設定」で GitHub と同期すると、写真を追加できます。</p>
        ) : (
          input.photos.length < MAX_PHOTOS && (
            <label className="button">
              {busy === 'photo' ? '準備中…' : '写真を追加'}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={busy !== null}
                className="visually-hidden"
                onChange={addPhotos}
              />
            </label>
          )
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy !== null}>
          保存する
        </button>
        <button type="button" onClick={onCancel}>
          キャンセル
        </button>
      </div>
    </form>
  )
}
