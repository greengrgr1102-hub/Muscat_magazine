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
  // 연도는 늘 보여요 — 올해부터 2000년까지 하나씩 (여러 해를 같이 고를 수 있어요)
  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: thisYear - 1999 }, (_, i) => thisYear - i)
  const years1 = years.map((y) => ({ v: String(y), label: String(y) }))
  const allRows = [rows[0], { key: 'era' as const, label: '연도', options: years1, years: true }, rows[1], rows[2]]
  // 장르(g)는 앨범 보기의 장르 고르기가 따로 다뤄요 — 여기서는 keep으로만 이어 받아요
  return (
    <div className="pfilters" role="group" aria-label="필터">
      {allRows.map((r, i) => (
        <div key={`${r.key}-${i}`} className={`pfilters__row${'years' in r ? ' pfilters__row--years' : ''}`}>
          <span className="pfilters__label">{r.label}</span>
          <div className="pfilters__chips">
            {r.options.map((o) => {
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
