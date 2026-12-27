import { useState, type FormEvent } from 'react'
import type { Visit, VisitInput } from '../domain/visit'

type Props = {
  prefectureId: string
  visit?: Visit
  onSubmit: (input: VisitInput) => void
  onCancel: () => void
}

const today = (): string => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const VisitForm = ({ prefectureId, visit, onSubmit, onCancel }: Props) => {
  const [input, setInput] = useState<VisitInput>({
    prefectureId,
    brewery: visit?.brewery ?? '',
    status: visit?.status ?? 'visited',
    visitedOn: visit?.visitedOn ?? today(),
    sake: visit?.sake ?? '',
    memo: visit?.memo ?? '',
  })
  const change = (changes: Partial<VisitInput>) => setInput({ ...input, ...changes })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (input.brewery.trim()) onSubmit(input)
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
      <div className="actions">
        <button type="submit" className="primary">
          保存する
        </button>
        <button type="button" onClick={onCancel}>
          キャンセル
        </button>
      </div>
    </form>
  )
}
