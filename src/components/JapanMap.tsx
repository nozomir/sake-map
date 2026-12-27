import { PREFECTURE_SHAPES, VIEW_BOX } from '../domain/japanShapes'
import { PREFECTURES } from '../domain/prefecture'
import type { PrefectureProgress } from '../domain/progress'

type Props = {
  byPrefecture: Map<string, PrefectureProgress>
  selectedId: string | null
  onSelect: (id: string) => void
}

/** 塗り分けの段階。凡例と CSS の .level-* に対応する */
export const levelOf = ({ visited, wishlist }: PrefectureProgress): string => {
  if (visited >= 5) return 'level-3'
  if (visited >= 2) return 'level-2'
  if (visited === 1) return 'level-1'
  return wishlist > 0 ? 'level-wish' : 'level-0'
}

export const JapanMap = ({ byPrefecture, selectedId, onSelect }: Props) => (
  <svg className="map" viewBox={VIEW_BOX} role="group" aria-label="日本地図">
    {PREFECTURES.map(({ id, name }) => {
      const progress = byPrefecture.get(id) ?? { visited: 0, wishlist: 0 }
      const label = `${name}（${progress.visited}蔵訪問）`
      return (
        <path
          key={id}
          d={PREFECTURE_SHAPES.get(id)}
          className={`prefecture ${levelOf(progress)}`}
          role="button"
          tabIndex={0}
          aria-label={label}
          aria-pressed={id === selectedId}
          onClick={() => onSelect(id)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            onSelect(id)
          }}
        >
          <title>{label}</title>
        </path>
      )
    })}
    {/* 選択枠が隣の県に隠れないよう、最後に重ねて描く */}
    {selectedId && <path d={PREFECTURE_SHAPES.get(selectedId)} className="selection" />}
  </svg>
)
