import { useMemo, useRef, useState } from 'react'
import { JapanMap } from './components/JapanMap'
import { Overview } from './components/Overview'
import { PrefecturePanel } from './components/PrefecturePanel'
import { Settings } from './components/Settings'
import { findPrefecture } from './domain/prefecture'
import { calculateProgress } from './domain/progress'
import { useVisits, type SyncState } from './useVisits'

type View = { kind: 'overview' } | { kind: 'settings' } | { kind: 'prefecture'; id: string }

const LEGEND = [
  ['level-0', '未訪問'],
  ['level-wish', '行きたい'],
  ['level-1', '1蔵'],
  ['level-2', '2〜4蔵'],
  ['level-3', '5蔵以上'],
] as const

const syncLabel = (state: SyncState): string => {
  switch (state.kind) {
    case 'off':
      return 'この端末に保存'
    case 'syncing':
      return '同期中…'
    case 'synced':
      return '同期済み'
    case 'error':
      return '同期エラー'
  }
}

export const App = () => {
  const { visits, save, repository, syncState, sync, connect, disconnect, exportJson } = useVisits()
  const [view, setView] = useState<View>({ kind: 'overview' })
  const panel = useRef<HTMLDivElement>(null)
  const progress = useMemo(() => calculateProgress(visits), [visits])
  const prefecture = view.kind === 'prefecture' ? findPrefecture(view.id) : undefined

  const show = (next: View) => {
    setView(next)
    // 1カラムのとき、パネルは地図の下にあるため見える位置まで動かす
    if (next.kind !== 'overview' && window.matchMedia('(max-width: 860px)').matches) {
      requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: 'smooth' }))
    }
  }
  const select = (id: string) => show({ kind: 'prefecture', id })
  const close = () => show({ kind: 'overview' })

  return (
    <>
      <header>
        <h1>酒蔵制覇マップ</h1>
        <button
          type="button"
          className={syncState.kind === 'error' ? 'sync error' : 'sync'}
          onClick={() => show({ kind: 'settings' })}
        >
          {syncLabel(syncState)}・設定
        </button>
      </header>
      <main>
        <div className="map-area">
          <div className="score">
            <p>
              <strong>{progress.conquered}</strong> / {progress.total} 都道府県
            </p>
            <p className="sub">
              {progress.conquered === progress.total
                ? `全国制覇！ ${progress.breweries}蔵を訪問`
                : `${progress.breweries}蔵を訪問・残り${progress.total - progress.conquered}`}
            </p>
            <progress value={progress.conquered} max={progress.total} aria-label="制覇した都道府県" />
          </div>
          <JapanMap
            byPrefecture={progress.byPrefecture}
            selectedId={prefecture?.id ?? null}
            onSelect={select}
          />
          <ul className="legend">
            {LEGEND.map(([level, label]) => (
              <li key={level}>
                <i className={level} />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="panel" ref={panel}>
          {prefecture ? (
            <PrefecturePanel
              key={prefecture.id}
              prefecture={prefecture}
              visits={visits}
              canAddPhotos={repository !== undefined}
              onSave={save}
              onClose={close}
            />
          ) : view.kind === 'settings' ? (
            <Settings
              repository={repository}
              syncState={syncState}
              onSync={() => void sync()}
              onConnect={connect}
              onDisconnect={disconnect}
              onImport={(imported) => void save(imported)}
              exportJson={exportJson}
              onClose={close}
            />
          ) : (
            <Overview progress={progress} onSelect={select} />
          )}
        </div>
      </main>
      <footer>
        地図:{' '}
        <a href="https://github.com/VictorCazanave/svg-maps" target="_blank" rel="noreferrer">
          svg-maps
        </a>
        （
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        ）を加工して使用
      </footer>
    </>
  )
}
