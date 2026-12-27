import { PREFECTURES } from '../domain/prefecture'
import type { Progress } from '../domain/progress'
import { levelOf } from './JapanMap'

type Props = { progress: Progress; onSelect: (id: string) => void }

export const Overview = ({ progress, onSelect }: Props) => (
  <section>
    <h2>地方ごとの進み具合</h2>
    <p className="hint">地図か下の一覧から都道府県を選ぶと、酒蔵を記録できます。</p>
    {progress.regions.map(({ region, conquered, total }) => (
      <div key={region} className="region">
        <div className="region-head">
          <h3>{region}</h3>
          <span className={conquered === total ? 'complete' : ''}>
            {conquered === total ? '制覇 ' : ''}
            {conquered} / {total}
          </span>
        </div>
        <ul className="chips">
          {PREFECTURES.filter((p) => p.region === region).map(({ id, name }) => {
            const p = progress.byPrefecture.get(id) ?? { visited: 0, wishlist: 0 }
            return (
              <li key={id}>
                <button type="button" className={`chip ${levelOf(p)}`} onClick={() => onSelect(id)}>
                  {name}
                  {p.visited > 0 && <b>{p.visited}</b>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    ))}
  </section>
)
