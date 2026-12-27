import { useState } from 'react'
import type { Prefecture } from '../domain/prefecture'
import { createVisit, deleteVisit, updateVisit, type Visit, type VisitInput } from '../domain/visit'
import type { NewPhoto } from '../storage/photoStore'
import { Photo } from './Photo'
import { VisitForm } from './VisitForm'

type Props = {
  prefecture: Prefecture
  visits: Visit[]
  canAddPhotos: boolean
  onSave: (visits: Visit[], photos?: NewPhoto[]) => Promise<void>
  onClose: () => void
}

const mapUrl = (prefecture: Prefecture, brewery: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${prefecture.name} ${brewery} 酒蔵`)}`

const formatDate = (date: string): string => {
  const [y, m, d] = date.split('-').map(Number)
  return `${y}年${m}月${d}日`
}

const newestFirst = (a: Visit, b: Visit): number =>
  b.visitedOn.localeCompare(a.visitedOn) || a.brewery.localeCompare(b.brewery, 'ja')

export const PrefecturePanel = ({ prefecture, visits, canAddPhotos, onSave, onClose }: Props) => {
  /** 'new' は追加、それ以外は編集中の記録の id */
  const [editing, setEditing] = useState<string | null>(null)
  const own = visits.filter((v) => !v.deleted && v.prefectureId === prefecture.id).sort(newestFirst)

  const submit = async (input: VisitInput, photos: NewPhoto[], visit?: Visit) => {
    await onSave([visit ? updateVisit(visit, input) : createVisit(input)], photos)
    setEditing(null)
  }
  const remove = (visit: Visit) => {
    if (window.confirm(`「${visit.brewery}」の記録を削除しますか？`)) void onSave([deleteVisit(visit)])
  }

  const renderGroup = (title: string, group: Visit[]) =>
    group.length > 0 && (
      <>
        <h3>{title}</h3>
        <ul className="visits">
          {group.map((visit) => (
            <li key={visit.id}>
              {editing === visit.id ? (
                <VisitForm
                  prefectureId={prefecture.id}
                  visit={visit}
                  canAddPhotos={canAddPhotos}
                  onSubmit={(input, photos) => submit(input, photos, visit)}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <article className="card">
                  <h4>{visit.brewery}</h4>
                  {visit.visitedOn && <p className="date">{formatDate(visit.visitedOn)}</p>}
                  {visit.sake && <p>銘柄: {visit.sake}</p>}
                  {visit.memo && <p className="memo">{visit.memo}</p>}
                  {visit.photos.length > 0 && (
                    <div className="photos">
                      {visit.photos.map((id, i) => (
                        <Photo key={id} id={id} alt={`${visit.brewery}の写真${i + 1}`} />
                      ))}
                    </div>
                  )}
                  <div className="links">
                    <a href={mapUrl(prefecture, visit.brewery)} target="_blank" rel="noreferrer">
                      Google マップで探す
                    </a>
                    <button type="button" onClick={() => setEditing(visit.id)}>
                      編集
                    </button>
                    <button type="button" onClick={() => remove(visit)}>
                      削除
                    </button>
                  </div>
                </article>
              )}
            </li>
          ))}
        </ul>
      </>
    )

  return (
    <section>
      <button type="button" className="back" onClick={onClose}>
        ← 一覧に戻る
      </button>
      <h2>{prefecture.name}</h2>
      {editing === 'new' ? (
        <VisitForm
          prefectureId={prefecture.id}
          canAddPhotos={canAddPhotos}
          onSubmit={(input, photos) => submit(input, photos)}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <button type="button" className="primary wide" onClick={() => setEditing('new')}>
          酒蔵を追加
        </button>
      )}
      {own.length === 0 && editing !== 'new' && (
        <p className="hint">まだ記録がありません。行った蔵や、行きたい蔵を追加しましょう。</p>
      )}
      {renderGroup('行った', own.filter((v) => v.status === 'visited'))}
      {renderGroup('行きたい', own.filter((v) => v.status === 'wishlist'))}
    </section>
  )
}
