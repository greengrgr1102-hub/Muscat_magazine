import type { Metadata } from 'next'
import Link from 'next/link'
import { EssentialBadge } from '@/components/EssentialBadge'
import { notFound } from 'next/navigation'
import { RichText } from '@/components/RichText'
import { ViewTracker } from '@/components/Track'
import { AnswerListen } from '@/components/AnswerListen'
import { listenFromRichText } from '@/lib/listen'
import { nameFor } from '@/lib/mediaText'
import { seriesFor } from '@/lib/series'
import { ArrowLink, Caption, CardGrid, Chip, Icon, Img, ListenLinks, SectionHeader, articleHref } from '@/components/ui'
import type { Article, User } from '@/payload-types'
import {
  LANG_CODE,
  HREFLANG,
  LANG_HTML,
  TYPE_LABEL,
  asArtists,
  asMedia,
  formatDate,
  getArticle,
  inLang,
  langVersions,
  nextArticle,
  originalOf,
  relatedArticles,
  withOriginalDefaults,
  type ArticleLang,
  type LangVersion,
} from '@/lib/data'

type Params = Promise<{ slug: string }>

const OG_LOCALE: Record<ArticleLang, string> = { ko: 'ko_KR', ja: 'ja_JP', en: 'en_US', 'zh-tw': 'zh_TW' }

/** 리치 텍스트에서 글자만 뽑아요 (검색 설명용) */
function plainText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const n = node as { text?: unknown; children?: unknown[]; root?: unknown; type?: string }
  if (n.root) return plainText(n.root)
  if (typeof n.text === 'string') return n.text
  if (!Array.isArray(n.children)) return ''
  const sep = n.type === 'paragraph' || n.type === 'heading' ? ' ' : ''
  return n.children.map(plainText).join('') + sep
}

/** 160자 안쪽으로 자르기 */
function summarize(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= 160) return t
  // 문장 끝(。. ! ?)에서 끊을 수 있으면 거기서 끊어요
  const head = t.slice(0, 160)
  const end = Math.max(...['。', '. ', '! ', '? ', '！', '？'].map((m) => head.lastIndexOf(m)))
  return end >= 60 ? head.slice(0, end + 1).trimEnd() : `${t.slice(0, 157).trimEnd()}…`
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const a = await getArticle(decodeURIComponent(slug))
  if (!a) return {}
  const versions = await langVersions(a)
  const href = (s: string) => `/articles/${encodeURIComponent(s)}`
  // 검색 결과 밑에 보이는 설명: 요약이 없으면 머리말 앞부분을 그 글의 언어 그대로 써요
  const description = a.excerpt || summarize(plainText(a.intro)) || undefined
  const original = versions.find((v) => v.lang === 'ko')
  return {
    title: a.title,
    description,
    alternates: {
      canonical: href(a.slug || slug),
      // 같은 글의 다른 언어 판을 검색엔진에 알려 줘요 (그 밖의 언어로 찾는 사람에겐 한국어 원문)
      ...(versions.length
        ? {
            languages: {
              ...Object.fromEntries(versions.map((v) => [HREFLANG[v.lang], href(v.slug)])),
              ...(original ? { 'x-default': href(original.slug) } : {}),
            },
          }
        : {}),
    },
    openGraph: { siteName: 'Muscat Magazine',
      title: a.title,
      description,
      locale: OG_LOCALE[(a.lang as ArticleLang) || 'ko'],
      alternateLocale: versions.filter((v) => !v.current).map((v) => OG_LOCALE[v.lang]),
    },
  }
}

export default async function ArticlePage({ params }: { params: Params }) {
  const { slug } = await params
  const found = await getArticle(decodeURIComponent(slug))
  if (!found) notFound()
  // 번역 글: 비워 둔 커버·아티스트 등은 원문 것을 쓰고, 다음 글·관련 글도 원문 기준으로
  const article = withOriginalDefaults(found)
  const base = originalOf(found) ?? article
  const lang = found.lang || 'ko'

  const [rel0, next0, versions] = await Promise.all([relatedArticles(base), nextArticle(base), langVersions(found)])
  // 외국어 글이면 관련 글·다음 글도 같은 언어 번역이 있으면 그걸로
  const [relDocs, [next]] = await Promise.all([inLang(rel0.docs, lang), inLang([next0], lang)])
  const related = { ...rel0, docs: relDocs }
  const artists = asArtists(article.artists)
  const author = typeof article.author === 'object' ? (article.author as User | null) : null
  const isPlaylist = article.type === 'playlist'
  const series = seriesFor(article.type)

  const metaInfo: [string, React.ReactNode][] = [
    ['Category', TYPE_LABEL[article.type]],
    ['Published', formatDate(article.publishedAt)],
  ]
  if (author?.name) metaInfo.push(['Editor', nameFor(author.name, lang)])
  if (artists.length)
    metaInfo.push([
      'Artists',
      <span key="a" className="inline-links">
        {artists.map((ar, i) => (
          <span key={ar.id}>
            <Link href={`/artists/${ar.slug}`} className="underline">
              {nameFor(ar.name, lang, ar.nameAlt)}
            </Link>
            {i < artists.length - 1 ? ', ' : ''}
          </span>
        ))}
      </span>,
    ])

  const meta = [formatDate(article.publishedAt)]
  const n = (ko: string, en: string, ja: string, zh: string) => (lang === 'en' ? en : lang === 'ja' ? ja : lang === 'zh-tw' ? zh : ko)
  if (isPlaylist && article.tracks?.length) {
    const c = article.tracks.length
    meta.push(n(`${c}곡`, `${c} tracks`, `${c}曲`, `${c} 首`))
  }
  if (article.type === 'release' && article.releases?.length) {
    const c = article.releases.length
    meta.push(n(`이번 주 ${c}건`, `${c} this week`, `今週 ${c}件`, `本週 ${c} 張`))
  }
  if (article.readingTime) {
    const m = article.readingTime
    meta.push(n(`읽는 시간 ${m}분`, `${m} min read`, `読了時間 ${m}分`, `閱讀時間 ${m} 分鐘`))
  }

  return (
    <article lang={lang !== 'ko' ? LANG_HTML[lang] : undefined}>
      <ViewTracker kind="article" id={article.id} />
      <header className={`article-head wrap${article.type === 'interview' ? ' article-head--inset' : ''}`}>
        <ArrowLink href="/articles" back>
          Articles
        </ArrowLink>
        <div className="article-head__meta">
          <Chip href={`/articles?type=${article.type}`}>{TYPE_LABEL[article.type]}</Chip>
          {series ? <Chip href={`/series/${series.slug}`}>{series.name}</Chip> : null}
          {meta.map((m) => (
            <span key={m} className="label">
              {m}
            </span>
          ))}
          {versions.length ? <LangSwitch versions={versions} /> : null}
        </div>
        <h1 className="h-xl article-head__title">{article.title}</h1>
        {/* 기사 정보(분류·날짜·에디터·아티스트)는 제목 바로 밑 */}
        {isPlaylist ? null : (
          <dl className="meta-list meta-list--head">
            {metaInfo.map(([k, v]) => (
              <div key={k}>
                <dt className="label">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {article.excerpt ? <p className="body-lg muted article-head__lead">{article.excerpt}</p> : null}
      </header>

      {isPlaylist ? (
        <PlaylistBody article={article} />
      ) : (
        <>
          {/* 인터뷰는 맨 위 큰 표지 사진 없이 바로 본문 (표지는 목록 카드·공유 이미지에만 쓰여요) */}
          {article.type !== 'interview' && (article.type !== 'release' || asMedia(article.cover)) ? (
            <figure className="wrap">
              <Img lang={article.lang} media={article.cover} label="Cover image" ratio="16 / 9" tone="tint" sizes="100vw" priority />
              <Caption lang={article.lang} media={article.cover} />
            </figure>
          ) : null}
          <div className="article-body wrap grid12">
            {/* 인터뷰 본문은 제목과 같은 폭으로 (왼쪽 끝 맞춤, 최대 1116px) */}
            <div
              className={`article-content ${
                article.type === 'release' ? 'col-9' : article.type === 'interview' ? 'article-content--wide' : 'col-7 col-start-5'
              }`}
            >
              <RichText lang={article.lang} data={article.intro} className="prose prose--lead" />
              {article.type === 'review' ? <ReviewBody article={article} /> : null}
              {article.type === 'interview' ? <InterviewBody article={article} /> : null}
              {article.type === 'release' ? <ReleaseBody article={article} /> : null}
              <RichText lang={article.lang} data={article.body} />
              {/* 인터뷰는 사진 모음 없이 (본문 사이 사진만) */}
              {article.type !== 'interview' ? <Gallery items={article.gallery} lang={article.lang} /> : null}
              <ListenLinks links={article.listen} label="Listen" />
              {article.tags?.length ? (
                <div className="chips">
                  {article.tags.map((t) => (
                    <Chip key={t} href={`/search?q=${encodeURIComponent(t)}`}>
                      #{t}
                    </Chip>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </>
      )}

      {next ? (
        <div className="wrap">
          <Link href={articleHref(next)} className="next-article">
            <span>
              <span className="label">Next</span>
              <span className="h-lg">{next.title}</span>
            </span>
            <Icon name="right" size={48} />
          </Link>
        </div>
      ) : null}

      {related.docs.length ? (
        <section className="wrap section" data-ev-zone="related">
          <SectionHeader title={related.sameArtist ? 'More from this artist' : 'More articles'} />
          <CardGrid articles={related.docs} />
        </section>
      ) : null}
    </article>
  )
}

/** 같은 글의 언어 판으로 넘어가는 버튼 (KR | JP) */
function LangSwitch({ versions }: { versions: LangVersion[] }) {
  return (
    <nav className="lang-switch" aria-label="언어 / Language">
      {versions.map((v) =>
        v.current ? (
          <span key={v.lang} className="lang-switch__item is-current" aria-current="page" lang={LANG_HTML[v.lang]}>
            {LANG_CODE[v.lang]}
          </span>
        ) : (
          <Link
            key={v.lang}
            href={`/articles/${v.slug}`}
            className="lang-switch__item"
            hrefLang={HREFLANG[v.lang]}
            lang={LANG_HTML[v.lang]}
            title={v.title}
          >
            {LANG_CODE[v.lang]}
          </Link>
        ),
      )}
    </nav>
  )
}

function ReviewBody({ article }: { article: Article }) {
  return (
    <>
      {(article.albums || []).map((al, i) => (
        <section key={al.id || i} id={`album-${i + 1}`} className={`album-block${al.essential ? ' album-block--essential' : ''}`}>
          <p className="label album-block__num">
            <span>{String(i + 1).padStart(2, '0')}</span>
            {al.essential ? <EssentialBadge size="md" link /> : null}
          </p>
          <h2 className="h-md">
            {al.albumTitle}
            {al.artistName ? ` — ${al.artistName}` : ''}
          </h2>
          {asMedia(al.cover) ? (
            <Img lang={article.lang} media={al.cover} ratio="1 / 1" className="album-block__cover" sizes="(max-width: 768px) 100vw, 400px" />
          ) : null}
          <RichText lang={article.lang} data={al.body} />
          <ListenLinks links={al.listen} />
        </section>
      ))}
      {article.editorsPick?.length ? (
        <div className="pick">
          <p className="label">Editor&apos;s Pick</p>
          <ol>
            {article.editorsPick.map((t, i) => (
              <li key={t.id || i}>
                <span className="label">{String(i + 1).padStart(2, '0')}</span>
                <span className="pick__title">{t.trackTitle}</span>
                <span className="small muted">{t.artistName}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </>
  )
}

type Face = { name: string; img?: string | null }

const norm = (x?: string | null) => (x || '').toLowerCase().replace(/\s+/g, '')
const thumbOf = (m: unknown) => {
  const md = asMedia(m as Parameters<typeof asMedia>[0])
  return md?.sizes?.thumb?.url || md?.sizes?.card?.url || md?.url || null
}

function InterviewBody({ article }: { article: Article }) {
  const artists = asArtists(article.artists)
  const band = artists[0]
  // 답한 사람 이름 → 얼굴. 탈퇴한 멤버도 기록이 남아 있으면 그대로 찾습니다.
  const members = new Map<string, Face>()
  for (const ar of artists) {
    for (const m of ar.members || []) {
      if (m?.name) members.set(norm(m.name), { name: m.name, img: thumbOf(m.photo) })
    }
  }
  const faceFor = (speaker?: string | null): Face | null => {
    if (speaker?.trim()) {
      const f = members.get(norm(speaker)) || { name: speaker.trim() }
      return { ...f, name: nameFor(f.name, article.lang) }
    }
    return band ? { name: nameFor(band.name, article.lang, band.nameAlt), img: thumbOf(band.face || band.photo) } : null
  }
  return (
    <>
      {(article.qa || []).map((q, i) => {
        const who = faceFor(q.speaker)
        return (
          <div key={q.id || i} className={`qa${q.question ? '' : ' qa--cont'}`}>
            {q.background ? <p className="qa__bg">{q.background}</p> : null}
            {q.question ? (
              <div className="qa__row qa__q">
                <span className="qa__mark qa__mark--q">Q.</span>
                <p className="h-md">{q.question}</p>
              </div>
            ) : null}
            <div className={`qa__row${who ? ' qa__a' : ''}`}>
              {who ? (
                <span className="qa__who">
                  {who.img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={who.img} alt={who.name} className="qa__face" loading="lazy" />
                  ) : (
                    <span className="qa__face qa__face--empty" aria-hidden>
                      {who.name.slice(0, 1)}
                    </span>
                  )}
                  <span className="qa__who-name">{who.name}</span>
                </span>
              ) : (
                <span className="qa__mark">A.</span>
              )}
              <RichText lang={article.lang} data={q.answer} />
            </div>
            <AnswerListen items={listenFromRichText(q.answer)} title={article.title} />
            {q.pullQuote ? <blockquote className="pull-quote h-lg">{q.pullQuote}</blockquote> : null}
          </div>
        )
      })}
    </>
  )
}

const KIND: Record<string, string> = { album: '정규 앨범', ep: 'EP', single: '싱글', live: '라이브 앨범' }

function ReleaseBody({ article }: { article: Article }) {
  const list = article.releases || []
  const groups = [
    { title: 'Album · EP', items: list.filter((r) => r.kind !== 'single') },
    { title: 'Single', items: list.filter((r) => r.kind === 'single') },
  ].filter((g) => g.items.length)
  return (
    <>
      {groups.map((g) => (
        <section key={g.title} className="release-group">
          <SectionHeader title={g.title} right={<span className="muted">{g.items.length}</span>} />
          <ul className="release-list">
            {g.items.map((r, i) => (
              <li key={r.id || i} className="release">
                <Img lang={article.lang} media={r.cover} ratio="1 / 1" className="release__cover" label="1:1" sizes="96px" />
                <span className="label release__date">
                  {formatDate(r.date, true)}
                  <span className="show-mobile"> · {KIND[r.kind || 'single']}</span>
                </span>
                <span className="release__title">
                  <span className="h-md">{r.releaseTitle}</span>
                  <span className="small muted">
                    {r.artistName}
                    <span className="hide-mobile"> · {KIND[r.kind || 'single']}</span>
                  </span>
                </span>
                <span className="muted release__note">{r.note}</span>
                {r.url ? (
                  <a className="chip chip--link" href={r.url} target="_blank" rel="noreferrer">
                    <span>듣기</span>
                    <Icon name="upright" size={14} />
                  </a>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function PlaylistBody({ article }: { article: Article }) {
  const tracks = article.tracks || []
  return (
    <div className="wrap playlist grid12">
      <div className="col-5 playlist__cover">
        <figure>
          <Img lang={article.lang} media={article.cover} ratio="1 / 1" tone="tint" label="Playlist cover 1:1" sizes="(max-width: 768px) 100vw, 40vw" priority />
          <Caption lang={article.lang} media={article.cover} />
        </figure>
        <ListenLinks links={article.listen} label="전체 듣기" large />
      </div>
      <div className="col-6 col-start-7 playlist__content">
        <RichText lang={article.lang} data={article.intro} className="prose prose--lead" />
        <ol className="tracklist">
          {tracks.map((t, i) => {
            const Row = t.url ? 'a' : 'div'
            return (
              <li key={t.id || i}>
                <Row className="track" {...(t.url ? { href: t.url, target: '_blank', rel: 'noreferrer' } : {})}>
                  <span className="label">{String(i + 1).padStart(2, '0')}</span>
                  <span className="track__info">
                    <span className="h-sm">{t.trackTitle}</span>
                    <span className="small muted">{t.artistName}</span>
                  </span>
                  <span className="small muted track__note">{t.note}</span>
                  <span className="label">{t.duration}</span>
                  {t.url ? <Icon name="upright" /> : <span />}
                </Row>
              </li>
            )
          })}
        </ol>
        <RichText lang={article.lang} data={article.body} />
      </div>
    </div>
  )
}

function Gallery({ items, lang }: { items: Article['gallery']; lang?: Article['lang'] }) {
  const photos = (items || []).map((m) => asMedia(m)).filter((m): m is NonNullable<ReturnType<typeof asMedia>> => Boolean(m?.url))
  if (!photos.length) return null
  return (
    <div className={`gallery ${photos.length === 1 ? 'gallery--single' : ''}`}>
      {photos.map((m) => (
        <figure key={m.id} className="gallery__item">
          <Img lang={lang} media={m} ratio={m.width && m.height ? `${m.width} / ${m.height}` : '4 / 3'} sizes="(max-width: 900px) 100vw, 50vw" />
          <Caption lang={lang} media={m} />
        </figure>
      ))}
    </div>
  )
}

export const revalidate = 60
