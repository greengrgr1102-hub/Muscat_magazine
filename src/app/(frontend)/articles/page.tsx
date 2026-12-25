import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Where } from 'payload'
import { GenreReadCard } from '@/components/GenreReadCard'
import { ArticleCard, Chip } from '@/components/ui'
import {
  LANG_CODE,
  LANG_HTML,
  TYPE_LABEL,
  TYPE_ORDER,
  findArticles,
  findTranslations,
  getArticleGenres,
  translationCounts,
  type ArticleLang,
} from '@/lib/data'
import { idOf } from '@/lib/studio'
import { seriesFor } from '@/lib/series'
import { genreReadSlugs } from '@/lib/genreReads'

export const metadata: Metadata = { title: 'Articles', alternates: { canonical: '/articles' } }

const PER_PAGE = 12
// 장르 읽기 글은 발행일 순서와 상관없이 글 세 개마다 하나씩 사이에 끼워요 (카드에 날짜도 적지 않아요)
const READ_TYPE = 'genre'
const READ_EVERY = 3

type SP = Promise<{ type?: string; genre?: string; page?: string; sort?: string; lang?: string }>

// 외국어 독자용 — 언어 칩을 누르면 그 언어로 번역된 글만 모아 보여요
const FOREIGN = ['en', 'ja', 'zh-tw'] as const
const DESC: Record<(typeof FOREIGN)[number], [string, string]> = {
  en: ['Interviews and stories translated into English.', 'Tap a card to read it in English.'],
  ja: ['日本語に翻訳したインタビューと記事です。', 'カードを押すと日本語で読めます。'],
  'zh-tw': ['翻譯成繁體中文的專訪與文章。', '點選卡片即可閱讀中文版。'],
}

export default async function ArticlesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams
  const onlyReads = sp.type === READ_TYPE
  const type = onlyReads || TYPE_ORDER.includes(sp.type as never) ? sp.type : undefined
  const genres = await getArticleGenres()
  const genre = genres.find((g) => g.slug === sp.genre)
  const page = Math.max(1, Number(sp.page) || 1)
  const sort = sp.sort === 'old' ? 'publishedAt' : '-publishedAt'
  const lang = FOREIGN.find((l) => l === sp.lang?.toLowerCase())
  const counts = await translationCounts()

  let res: { docs: Awaited<ReturnType<typeof findArticles>>['docs']; totalDocs: number }
  if (onlyReads) {
    res = { docs: [], totalDocs: 0 }
  } else if (lang) {
    // 이 언어 번역이 아직 없으면 영어판으로, 영어판도 없으면 전체 글로
    if (!counts[lang]) redirect(lang !== 'en' && counts.en ? '/articles?lang=en' : '/articles')
    let all = await findTranslations(lang)
    if (type) all = all.filter((a) => a.type === type)
    if (genre) all = all.filter((a) => (a.genres || []).some((g) => idOf(g) === genre.id))
    if (sp.sort === 'old') all = [...all].reverse()
    res = { docs: all.slice(0, PER_PAGE * page), totalDocs: all.length }
  } else {
    const and: Where[] = []
    if (type) and.push({ type: { equals: type } })
    if (genre) and.push({ genres: { in: [genre.id] } })
    res = await findArticles({ where: and.length ? { and } : undefined, limit: PER_PAGE * page, sort })
  }
  const langs = FOREIGN.filter((l) => counts[l])
  // 다른 종류를 골랐을 땐 빼고, 장르를 골랐으면 그 장르 글만
  const reads = type && !onlyReads ? [] : genreReadSlugs().filter((s) => !genre || s === genre.slug)
  const total = res.totalDocs + reads.length
  const cards: ReactNode[] = []
  let nextRead = 0
  const addRead = () => {
    const slug = reads[nextRead++]
    cards.push(<GenreReadCard key={`read-${slug}`} slug={slug} lang={lang || 'ko'} />)
  }
  res.docs.forEach((a, i) => {
    cards.push(<ArticleCard key={a.id} article={a} index={i} />)
    if ((i + 1) % READ_EVERY === 0 && nextRead < reads.length) addRead()
  })
  // 글이 모자라 못 끼운 것은 마지막 쪽 끝에
  if (res.docs.length >= res.totalDocs) while (nextRead < reads.length) addRead()
  const series = type && !onlyReads ? seriesFor(type as never) : null

  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    const next = { lang, type, genre: genre?.slug, sort: sp.sort, ...patch }
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v)
    const s = p.toString()
    return s ? `/articles?${s}` : '/articles'
  }

  return (
    <>
      <section className="page-title wrap">
        <h1 className="page-title__h">
          <span className="display-lg">Articles</span>
          <sup className="label">{total}</sup>
        </h1>
        {lang ? (
          <p className="muted page-title__desc" lang={LANG_HTML[lang as ArticleLang]}>
            {DESC[lang][0]}
            <br />
            {DESC[lang][1]}
          </p>
        ) : (
          <p className="muted page-title__desc">
            리뷰, 큐레이션, 인터뷰, 발매 소식까지.
            <br />
            머스캣 매거진의 모든 글을 모았습니다.
          </p>
        )}
        {langs.length ? (
          <nav className="lang-chips" aria-label="Language">
            <Link href={qs({ lang: undefined, page: undefined })} className={lang ? '' : 'is-on'} hrefLang="ko">
              KR
            </Link>
            {langs.map((l) => (
              <Link
                key={l}
                href={qs({ lang: l, page: undefined })}
                className={lang === l ? 'is-on' : ''}
                hrefLang={LANG_HTML[l as ArticleLang]}
              >
                {LANG_CODE[l as ArticleLang]} <sup>{counts[l]}</sup>
              </Link>
            ))}
          </nav>
        ) : null}
      </section>

      <section className="wrap">
        <div className="filter-bar">
          <div className="chips chips--scroll">
            <Chip href={qs({ type: undefined })} active={!type}>
              All
            </Chip>
            {TYPE_ORDER.map((t) => (
              <Chip key={t} href={qs({ type: t })} active={type === t}>
                {TYPE_LABEL[t]}
              </Chip>
            ))}
            <Chip href={qs({ type: READ_TYPE })} active={onlyReads}>
              Genre
            </Chip>
          </div>
          <div className="filter-bar__right">
            <details className="dropdown">
              <summary>
                {genre ? genre.name : lang ? 'All genres' : '장르 전체'}
                <span aria-hidden="true">↓</span>
              </summary>
              <div className="dropdown__menu">
                <Link href={qs({ genre: undefined })}>{lang ? 'All genres' : '장르 전체'}</Link>
                {genres.map((g) => (
                  <Link key={g.id} href={qs({ genre: g.slug || undefined })}>
                    {g.name}
                  </Link>
                ))}
              </div>
            </details>
            <Link className="dropdown-link" href={qs({ sort: sp.sort === 'old' ? undefined : 'old' })}>
              {sp.sort === 'old' ? (lang ? 'Oldest' : '오래된순') : lang ? 'Newest' : '최신순'} <span aria-hidden="true">↓</span>
            </Link>
          </div>
        </div>
      </section>

      {series ? (
        <section className="wrap">
          <Link className="series-banner" href={`/series/${series.slug}`}>
            <span className="label">연재</span>
            <span className="series-banner__name">{series.name}</span>
            <span className="muted">{series.tagline}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </section>
      ) : null}

      <section className="wrap section">
        <div lang={lang ? LANG_HTML[lang as ArticleLang] : undefined}>
          {cards.length ? (
            <div className="card-grid">{cards}</div>
          ) : (
            <p className="empty">{lang ? 'No articles yet.' : '조건에 맞는 글이 아직 없습니다.'}</p>
          )}
        </div>
        {res.totalDocs > res.docs.length ? (
          <div className="pagination">
            <Link className="btn btn--outline" href={qs({ page: String(page + 1) })} scroll={false}>
              <span>더 보기</span>
            </Link>
            <p className="label">
              {cards.length} / {total}
            </p>
          </div>
        ) : null}
      </section>
    </>
  )
}
