import Link from 'next/link'
import { COUNTRY_OPTIONS, ERA_OPTIONS, TYPE_OPTIONS, type PickFilter } from '@/lib/data'

// 곡·앨범 목록 위의 필터: 발매 시기 · 연도 · 나라 · 앨범 형태.
// 누르면 주소가 바뀌는 링크라, 필터를 건 화면을 그대로 공유할 수 있어요.
// 칩은 여러 개 고를 수 있어요 — 같은 줄 안에서는 "또는"(한국 + 일본), 줄끼리는 "그리고"(한국 · 2024년 · EP).
// 켜진 칩을 다시 누르면 꺼져요.
export function PickFilters({
  base,
  keep,
  f,
  anchor = '',
}: {
  base: string
  /** 필터 말고 유지할 값 (검색어, 정렬 등) */
  keep: Record<string, string>
  f: PickFilter
  anchor?: string
}) {
  const href = (next: PickFilter) => {
    const p = new URLSearchParams(keep)
    if (next.era?.length) p.set('era', next.era.join(','))
    if (next.c?.length) p.set('c', next.c.join(','))
    if (next.type?.length) p.set('type', next.type.join(','))
    const s = p.toString()
    return `${base}${s ? `?${s}` : ''}${anchor}`
  }
  const toggle = (key: 'era' | 'c' | 'type', v: string): PickFilter => {
    const cur = f[key] || []
    const list = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
    return { ...f, [key]: list.length ? list : undefined }
  }
  const rows = [
    { key: 'era' as const, label: '시기', options: ERA_OPTIONS as readonly { v: string; label: string }[] },
    { key: 'c' as const, label: '나라', options: COUNTRY_OPTIONS as readonly { v: string; label: string }[] },
    { key: 'type' as const, label: '형태', options: TYPE_OPTIONS as readonly { v: string; label: string }[] },
  ]
  const any = Boolean(f.era?.length || f.c?.length || f.type?.length)
  // 연도: 따로 줄을 두지 않고, 10년 묶음(2020년대 등)을 누르면 그 옆에 작은 숫자('26 '25 …)로 펼쳐져요.
  // 연도를 고르면 그 10년 묶음 대신 고른 해만 걸려요. 10년 묶음을 다시 누르면 그 묶음의 연도까지 모두 꺼져요.
  const thisYear = new Date().getFullYear()
  const DECADES: Record<string, number> = { '2020s': 2020, '2010s': 2010, '2000s': 2000 }
  const era = f.era || []
  const yearsOf = (d: number) =>
    Array.from({ length: 10 }, (_, i) => d + 9 - i).filter((y) => y <= thisYear)
  const inDecade = (d: number, v: string) => /^\d{4}$/.test(v) && Math.floor(Number(v) / 10) * 10 === d
  const withEra = (list: string[]): PickFilter => ({ ...f, era: list.length ? list : undefined })
  // 장르(g)는 앨범 보기의 장르 고르기가 따로 다뤄요 — 여기서는 keep으로만 이어 받아요
  return (
    <div className="pfilters" role="group" aria-label="필터">
      {rows.map((r) => (
        <div key={r.key} className="pfilters__row">
          <span className="pfilters__label">{r.label}</span>
          <div className="pfilters__chips">
            {r.options.map((o) => {
              const d = r.key === 'era' ? DECADES[o.v] : undefined
              if (d === undefined) {
                const on = Boolean(f[r.key]?.includes(o.v))
                return (
                  <Link
                    key={o.v}
                    href={href(toggle(r.key, o.v))}
                    className={`chip${on ? ' chip--active' : ''}`}
                    aria-pressed={on}
                    scroll={false}
                  >
                    {o.label}
                  </Link>
                )
              }
              const whole = era.includes(o.v)
              const picked = era.filter((v) => inDecade(d, v))
              const open = whole || picked.length > 0
              const rest = era.filter((v) => v !== o.v && !inDecade(d, v))
              return (
                <span key={o.v} className={`pfilters__decade${open ? ' is-open' : ''}`}>
                  <Link
                    href={href(withEra(open ? rest : [...rest, o.v]))}
                    className={`chip${open ? ' chip--active' : ''}`}
                    aria-pressed={open}
                    scroll={false}
                  >
                    {o.label}
                  </Link>
                  {open ? (
                    <span className="pfilters__years" aria-label={`${o.label} 연도`}>
                      {yearsOf(d).map((y) => {
                        const v = String(y)
                        const on = picked.includes(v)
                        const next = on ? picked.filter((x) => x !== v) : [...picked, v]
                        // 마지막 연도를 끄면 10년 묶음 전체로 돌아가요
                        const list = next.length ? [...rest, ...next] : [...rest, o.v]
                        return (
                          <Link
                            key={v}
                            href={href(withEra(list))}
                            className={`pfilters__year${on ? ' is-on' : ''}`}
                            aria-pressed={on}
                            scroll={false}
                          >
                            {"'" + v.slice(2)}
                          </Link>
                        )
                      })}
                    </span>
                  ) : null}
                </span>
              )
            })}
          </div>
        </div>
      ))}
      {any ? (
        <Link href={href({})} className="pfilters__reset small" scroll={false}>
          필터 지우기
        </Link>
      ) : null}
    </div>
  )
}
