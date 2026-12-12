import type { Metadata } from 'next'
import Link from 'next/link'
import { Chip } from '@/components/ui'
import { listArtistsForIndex } from '@/lib/data'

export const metadata: Metadata = { title: 'Artists', alternates: { canonical: '/artists' } }

// 아티스트 페이지 전체를 가나다 · ABC 색인으로 (이름만 — 장르 등은 눌러 들어가서)
const FILTERS = [
  { v: '', label: '전체' },
  { v: 'kr', label: '한국' },
  { v: 'jp', label: '일본' },
  { v: 'etc', label: '그 밖' },
] as const

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const MERGE: Record<string, string> = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ' }

function initialOf(name: string) {
  const c = name.trim().charAt(0)
  const code = c.charCodeAt(0)
  if (code >= 0xac00 && code <= 0xd7a3) {
    const ch = CHO[Math.floor((code - 0xac00) / 588)]
    return MERGE[ch] || ch
  }
  if (/[a-z]/i.test(c)) return c.toUpperCase()
  return '#'
}
// 한글 묶음 → 알파벳 묶음 → 그 밖(#) 순서
const groupRank = (g: string) => (/[ㄱ-ㅎ]/.test(g) ? 0 : /[A-Z]/.test(g) ? 1 : 2)

type SP = Promise<{ c?: string }>

export default async function ArtistsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams
  const c = FILTERS.some((f) => f.v === sp.c) ? (sp.c as string) : ''
  const all = await listArtistsForIndex()
  const shown = all.filter((a) => {
    const b = a.basedIn || ''
    if (c === 'kr') return b.includes('한국')
    if (c === 'jp') return b.includes('일본')
    if (c === 'etc') return !b.includes('한국') && !b.includes('일본')
    return true
  })
  const groups = new Map<string, typeof shown>()
  for (const a of shown) {
    const g = initialOf(a.name)
    groups.set(g, [...(groups.get(g) || []), a])
  }
  const ordered = [...groups.entries()].sort(([a], [b]) => groupRank(a) - groupRank(b) || a.localeCompare(b, 'ko'))
  for (const [, list] of ordered) list.sort((x, y) => x.name.localeCompare(y.name, 'ko'))

  return (
    <>
      <section className="page-title wrap">
        <h1 className="page-title__h">
          <span className="display-lg">Artists</span>
          <sup className="label">{all.length}</sup>
        </h1>
        <p className="muted page-title__desc">
          머스캣 매거진이 기록한 아티스트들.
          <br />
          이름을 누르면 소개 · 인터뷰 · 디스코그래피로 이어져요.
        </p>
      </section>

      <section className="wrap">
        <div className="filter-bar">
          <div className="chips chips--scroll">
            {FILTERS.map((f) => (
              <Chip key={f.v || 'all'} href={f.v ? `/artists?c=${f.v}` : '/artists'} active={c === f.v}>
                {f.label}
              </Chip>
            ))}
          </div>
        </div>

        <nav className="aindex__jump" aria-label="첫 글자로 이동">
          {ordered.map(([g]) => (
            <a key={g} href={`#a-${encodeURIComponent(g)}`}>
              {g}
            </a>
          ))}
        </nav>

        <div className="aindex">
          {ordered.map(([g, list]) => (
            <section key={g} id={`a-${encodeURIComponent(g)}`} className="aindex__group">
              <h2 className="aindex__letter">{g}</h2>
              <ul className="aindex__names">
                {list.map((a) => (
                  <li key={a.id}>
                    <Link href={`/artists/${a.slug}`}>{a.name}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </>
  )
}

