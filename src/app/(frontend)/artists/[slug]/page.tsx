import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RichText } from '@/components/RichText'
import {
  ArrowLink,
  Button,
  Caption,
  CardGrid,
  Chip,
  Img,
  Lines,
  ListenLinks,
  SectionHeader,
  articleHref,
} from '@/components/ui'
import { toRow } from '@/components/Picks'
import { PickList } from '@/components/PickList'
import {
  TYPE_LABEL,
  TYPE_ORDER,
  albumKeyOf,
  asGenres,
  asMedia,
  findArticles,
  findPicks,
  formatDate,
  getArtist,
} from '@/lib/data'
import type { Artist, Pick } from '@/payload-types'
import { ArtistNews } from '@/components/ArtistNews'
import { NOINDEX, artistHasWriting } from '@/lib/indexable'
import { hasStudio, postsFor } from '@/lib/studio'
import { ArtistMusic } from '@/components/ArtistMusic'
import { FollowButton } from '@/components/FollowButton'
import { followerCount, publishedReleases } from '@/lib/releases'

type Params = Promise<{ slug: string }>
type SP = Promise<{ type?: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const a = await getArtist(decodeURIComponent(slug))
  if (!a) return {}
  // 소개 글도, 연결된 글(인터뷰 등)도 없는 아티스트는 검색에 올리지 않아요 (사이트에서는 그대로)
  const writing =
    artistHasWriting(a) ||
    (await findArticles({ where: { artists: { in: [a.id] } }, limit: 1 })).totalDocs > 0
  return {
    title: a.name,
    description: a.noteHeadline || undefined,
    alternates: { canonical: `/artists/${encodeURIComponent(a.slug || slug)}` },
    openGraph: { siteName: 'Muscat Magazine', title: a.name },
    ...(writing ? {} : { robots: NOINDEX }),
  }
}

export default async function ArtistPage({
  params,
  searchParams,
}: {
  params: Params
  searchParams: SP
}) {
  const { slug } = await params
  const sp = await searchParams
  const artist = await getArtist(decodeURIComponent(slug))
  if (!artist) notFound()

  const genres = asGenres(artist.genres)
  const filter = TYPE_ORDER.includes(sp.type as never) ? sp.type : undefined
  const [interviews, all, picks, news, studioOpen, releases, fans] = await Promise.all([
    findArticles({
      where: { and: [{ artists: { in: [artist.id] } }, { type: { equals: 'interview' } }] },
      limit: 10,
    }),
    findArticles({ where: { artists: { in: [artist.id] } }, limit: 100 }),
    findPicks({ where: { artist: { equals: artist.id } }, limit: 500 }),
    postsFor(artist.id, 3),
    hasStudio(artist.id),
    publishedReleases(artist),
    followerCount(artist.id),
  ])
  const artistHref = `/artists/${encodeURIComponent(artist.slug || slug)}`
  const nonInterview = all.docs.filter((a) => a.type !== 'interview')
  const shown = filter ? all.docs.filter((a) => a.type === filter) : nonInterview
  const types = TYPE_ORDER.filter(
    (t) => t !== 'interview' && nonInterview.some((a) => a.type === t),
  )
  const info = [
    ['Genre', genres.map((g) => g.name).join(', ')],
    ['Based in', artist.basedIn],
    ['Active', artist.active],
  ].filter(([, v]) => v)

  return (
    <>
      <section className="wrap artist-head">
        <ArrowLink href="/search" back>
          검색
        </ArrowLink>
        <div className="artist-head__row">
          <div>
            <p className="label">Artist</p>
            <h1 className="display-lg">{artist.name}</h1>
            <FollowButton artistId={artist.id} initialCount={fans} />
          </div>
          {genres.length ? (
            <div className="chips">
              {genres.map((g) => (
                <Chip key={g.id} href={`/genres/${g.slug}`}>
                  {g.name}
                </Chip>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="wrap section grid12 artist-intro">
        <div className="col-5">
          <figure>
            <Img
              media={artist.photo}
              label="Artist photo 4:5"
              sizes="(max-width: 768px) 100vw, 40vw"
              priority
            />
            <Caption media={artist.photo} />
          </figure>
        </div>
        <div className="col-6 col-start-7 artist-intro__text">
          {artist.noteHeadline || artist.note ? (
            <div className="stack-20">
              <p className="label">Editor&apos;s Note</p>
              {artist.noteHeadline ? (
                <p className="h-md">
                  <Lines text={artist.noteHeadline} />
                </p>
              ) : null}
              <RichText data={artist.note} className="prose prose--lead" />
            </div>
          ) : null}
          {info.length ? (
            <dl className="info-rows">
              {info.map(([k, v]) => (
                <div key={k}>
                  <dt className="label">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <Members list={artist.members} />
          <ListenLinks links={artist.links} label="Listen" />
          {studioOpen ? (
            <p className="artist-letter">
              <Button href={`${artistHref}/letter`} icon={null}>
                ✉ 팬레터 보내기
              </Button>
            </p>
          ) : (
            <p className="artist-claim small">
              <Link href="/studio/login">
                이 페이지의 아티스트인가요? 직접 소식을 올리고 팬레터를 받아 보세요 →
              </Link>
            </p>
          )}
        </div>
      </section>

      <ArtistMusic releases={releases} />

      {news.total ? <ArtistNews posts={news.docs} total={news.total} base={artistHref} /> : null}

      {interviews.docs.length ? (
        <section className="wrap section">
          <SectionHeader
            title="Interview"
            right={<span className="muted">{interviews.docs.length}</span>}
          />
          <div className="stack-48">
            {interviews.docs.map((iv) => (
              <div key={iv.id} className="interview-item grid12">
                <Link href={articleHref(iv)} className="col-6">
                  <Img
                    media={iv.cover}
                    ratio="3 / 2"
                    tone="dark"
                    label="Interview image 3:2"
                    sizes="(max-width: 768px) 100vw, 50vw"
                  />
                </Link>
                <div className="col-5 col-start-8 interview-item__copy">
                  <p className="label">Interview · {formatDate(iv.publishedAt)}</p>
                  <h3 className="h-lg">{iv.title}</h3>
                  {iv.excerpt ? <p className="muted">{iv.excerpt}</p> : null}
                  <Button href={articleHref(iv)} variant="outline">
                    인터뷰 읽기
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {nonInterview.length ? (
        <section className="wrap section">
          <SectionHeader
            title="Articles"
            right={
              types.length > 1 ? (
                <div className="chips chips--scroll">
                  <Chip href={`/artists/${artist.slug}`} active={!filter}>
                    All {nonInterview.length}
                  </Chip>
                  {types.map((t) => (
                    <Chip key={t} href={`/artists/${artist.slug}?type=${t}`} active={filter === t}>
                      {TYPE_LABEL[t]}
                    </Chip>
                  ))}
                </div>
              ) : (
                <span className="muted">{nonInterview.length}</span>
              )
            }
          />
          <CardGrid articles={shown} />
        </section>
      ) : null}

      <Discography picks={picks.docs.filter((p) => !isFeature(p, artist))} artist={artist} />

      {picks.docs.length ? (
        <section className="wrap section">
          <SectionHeader
            title="Editor's Picks"
            right={<span className="muted">{picks.totalDocs}</span>}
          />
          <PickList
            rows={picks.docs.slice(0, 50).map(toRow)}
            groupByMonth={false}
            label={artist.name}
          />
        </section>
      ) : null}
    </>
  )
}

const DISCO_TYPE: Record<string, string> = { album: '정규', ep: 'EP', single: '싱글' }

// 피처링으로만 참여한 곡인지: 곡 아티스트 목록에서 첫 번째(메인)가 아니거나, 곡 제목의 (feat. …)에 이름이 있으면 피처링
const nameKey = (s: string) => s.toLowerCase().replace(/\s+/g, '')
function isFeature(p: Pick, artist: Artist) {
  const names = new Set(
    [artist.name || '', ...String(artist.nameAlt || '').split(/[,，]/)]
      .map((n) => nameKey(n.trim()))
      .filter(Boolean),
  )
  const whole = nameKey(p.artistName || '')
  if (names.has(whole)) return false
  const list = String(p.artistName || '')
    .split(',')
    .map((n) => nameKey(n.trim()))
  if (names.has(list[0])) return false
  if (list.slice(1).some((n) => names.has(n))) return true
  const feat = /\((?:feat|ft|featuring|with)\.?\s+([^)]*)\)/i.exec(p.track || '')?.[1]
  if (feat && feat.split(/[,&]| and /).some((n) => names.has(nameKey(n.trim())))) return true
  return false
}

// 이 아티스트 픽의 앨범을 발매 연도별로 쌓아 보여 줘요 (오래된 연도가 위 — 데뷔부터 순서대로)
function Discography({ picks, artist }: { picks: Pick[]; artist: Artist }) {
  // 데뷔작(자동): 커버 키가 같거나, 이름이 같고 발매 연도가 같으면 DEBUT 표시
  const dk = (s?: string | null) => (s || '').toLowerCase().replace(/[\s\p{P}]/gu, '')
  const isDebut = (a: { key?: string | null; title: string; date?: string | null }) =>
    Boolean(
      (artist.debutCover && a.key && a.key === artist.debutCover) ||
      (artist.debutTitle &&
        dk(a.title) === dk(artist.debutTitle) &&
        (a.date || '').slice(0, 4) === (artist.debutDate || '').slice(0, 4)),
    )
  type Album = {
    title: string
    cover?: string | null
    date?: string | null
    type?: string | null
    n: number
    key?: string | null
  }
  const albums = new Map<string, Album>()
  for (const p of picks) {
    const title = (p.album || '').trim()
    if (!title) continue
    const a = albums.get(title) || { title, n: 0 }
    a.n += 1
    a.cover = a.cover || p.coverUrl
    a.key = a.key || albumKeyOf(p.coverUrl)
    a.date = a.date || p.releaseDate
    a.type = a.type || p.releaseType
    albums.set(title, a)
  }
  if (!albums.size) return null
  const byYear = new Map<string, Album[]>()
  for (const a of albums.values()) {
    const y = /^\d{4}/.test(a.date || '') ? (a.date as string).slice(0, 4) : ''
    byYear.set(y, [...(byYear.get(y) || []), a])
  }
  const years = [...byYear.entries()].sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b)))
  return (
    <section className="wrap section">
      <SectionHeader title="Discography" right={<span className="muted">{albums.size}</span>} />
      <ol className="disco">
        {years.map(([y, list]) => (
          <li key={y || 'none'} className="disco__year">
            <p className="disco__y">{y || '연도 모름'}</p>
            <ul className="disco__albums">
              {list
                .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
                .map((a) => (
                  <li key={a.title} className="disco__item">
                    <DiscoLink albumKey={a.key}>
                      {a.cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={a.cover.replace('ab67616d00004851', 'ab67616d00001e02')}
                          alt=""
                          className="disco__cover"
                          loading="lazy"
                        />
                      ) : (
                        <span className="disco__cover disco__cover--empty" aria-hidden />
                      )}
                      <span className="disco__title">
                        {a.title}
                        {isDebut(a) ? <span className="disco__debut">DEBUT</span> : null}
                      </span>
                      <span className="disco__meta">
                        {[a.type ? DISCO_TYPE[a.type] : null, `${a.n}곡 픽`]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </DiscoLink>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  )
}

function DiscoLink({ albumKey, children }: { albumKey?: string | null; children: ReactNode }) {
  return albumKey ? (
    <Link href={`/picks/albums/${albumKey}`} className="disco__link">
      {children}
    </Link>
  ) : (
    <div className="disco__link">{children}</div>
  )
}

type MemberRow = NonNullable<Artist['members']>[number]

function Members({ list }: { list?: Artist['members'] }) {
  const all = (list || []).filter((m): m is MemberRow => Boolean(m?.name))
  if (!all.length) return null
  const now = all.filter((m) => !m.left)
  const former = all.filter((m) => m.left)
  const Row = ({ m }: { m: MemberRow }) => {
    const md = asMedia(m.photo)
    const src = md?.sizes?.thumb?.url || md?.sizes?.card?.url || md?.url
    // 멤버에 아티스트 페이지가 연결돼 있으면 이름을 누를 수 있어요 (예: 김춘추 → 놀이도감)
    const page = m.artist && typeof m.artist === 'object' ? m.artist.slug : null
    return (
      <li className={`member${m.left ? ' member--left' : ''}`}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={m.name} className="member__face" loading="lazy" />
        ) : (
          <span className="member__face member__face--empty" aria-hidden>
            {m.name.slice(0, 1)}
          </span>
        )}
        {page ? (
          <Link href={`/artists/${page}`} className="member__name member__name--link">
            {m.name}
          </Link>
        ) : (
          <span className="member__name">{m.name}</span>
        )}
        {m.role || m.period ? (
          <span className="member__role">{[m.role, m.period].filter(Boolean).join(' · ')}</span>
        ) : null}
      </li>
    )
  }
  return (
    <div className="members">
      {now.length ? (
        <div className="stack-20">
          <p className="label">Members</p>
          <ul className="members__grid">
            {now.map((m) => (
              <Row key={m.id || m.name} m={m} />
            ))}
          </ul>
        </div>
      ) : null}
      {former.length ? (
        <div className="stack-20">
          <p className="label">Former Members</p>
          <ul className="members__grid">
            {former.map((m) => (
              <Row key={m.id || m.name} m={m} />
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
