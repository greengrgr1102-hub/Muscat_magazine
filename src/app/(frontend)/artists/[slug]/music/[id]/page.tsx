import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLink } from '@/components/ui'
import { FollowButton } from '@/components/FollowButton'
import { ReleaseGet, ReleasePlay } from '@/components/ReleaseActions'
import { getArtist, getClient } from '@/lib/data'
import { currentMember } from '@/lib/member'
import { followerCount, mmss, releaseView, songsOf } from '@/lib/releases'
import { idOf } from '@/lib/studio'
import type { Release } from '@/payload-types'

type Params = Promise<{ slug: string; id: string }>
export const dynamic = 'force-dynamic'

async function load(slug: string, id: string) {
  const artist = await getArtist(decodeURIComponent(slug))
  if (!artist || !/^\d+$/.test(id)) return null
  const payload = await getClient()
  const r = (await payload
    .findByID({ collection: 'releases', id: Number(id), depth: 1, overrideAccess: true })
    .catch(() => null)) as Release | null
  if (!r || r.hidden || r.status !== 'published' || idOf(r.artist) !== artist.id) return null
  return { artist, r, v: releaseView(r, artist.slug || slug) }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, id } = await params
  const d = await load(slug, id)
  if (!d) return {}
  return {
    title: `${d.v.title} — ${d.artist.name}`,
    description: d.v.about?.slice(0, 140) || `${d.artist.name}의 ${d.v.kindLabel} · 머스캣 스튜디오`,
    openGraph: { siteName: 'Muscat Magazine', images: d.v.coverUrl ? [d.v.coverUrl] : undefined },
  }
}

// 스튜디오 발매 페이지 — 피그마 M11 (밴드캠프 방식: 전곡 무료 듣기 + 아티스트가 정한 가격으로 받기)
export default async function ReleasePage({ params }: { params: Params }) {
  const { slug, id } = await params
  const d = await load(slug, id)
  if (!d) notFound()
  const { artist, v } = d
  const payload = await getClient()
  const member = await currentMember()
  const [got, owned, fans] = await Promise.all([
    payload.count({ collection: 'collection-items', where: { release: { equals: v.id } }, overrideAccess: true }),
    member
      ? payload.count({
          collection: 'collection-items',
          where: { and: [{ release: { equals: v.id } }, { member: { equals: member.id } }] },
          overrideAccess: true,
        })
      : Promise.resolve({ totalDocs: 0 }),
    followerCount(artist.id),
  ])
  const songs = songsOf(v, artist.name)
  const label = `${artist.name} — ${v.title}`
  const artistHref = `/artists/${encodeURIComponent(artist.slug || slug)}`
  const total = v.tracks.reduce((n, t) => n + (t.duration || 0), 0)

  return (
    <article className="wrap srel">
      <ArrowLink href={artistHref} back>
        {artist.name}
      </ArrowLink>
      <div className="srel__grid">
        <div className="srel__cover">
          {v.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v.coverUrl} alt={`${v.title} 커버`} />
          ) : (
            <span aria-hidden>{v.title.slice(0, 1)}</span>
          )}
        </div>
        <div className="srel__side">
          <p className="label">
            {v.kindLabel} · {(v.releaseDate || '').slice(0, 10).replace(/-/g, '. ')}
          </p>
          <h1 className="display-lg srel__title">{v.title}</h1>
          <p className="srel__artist">
            <Link href={artistHref}>{artist.name}</Link>
            <FollowButton artistId={artist.id} initialCount={fans} />
          </p>
          <p className="srel__meta muted small">
            {v.tracks.length}곡{total ? ` · ${mmss(total)}` : ''} · 받은 팬 {got.totalDocs.toLocaleString('ko-KR')}명
          </p>
          <ReleasePlay songs={songs} label={label} className="rel-play">
            ▶ 전곡 듣기
          </ReleasePlay>
          <ReleaseGet releaseId={v.id} price={v.price} signedIn={Boolean(member)} owned={owned.totalDocs > 0} />
        </div>
      </div>

      <section className="srel__tracks">
        <h2 className="label">Tracklist</h2>
        <ol className="rel-tl">
          {v.tracks.map((t, i) => (
            <li key={i}>
              <ReleasePlay songs={songs} label={label} index={songs.findIndex((s) => s.id === -(v.id * 100 + i + 1))} className="rel-tl__row">
                <span className="rel-tl__n">{i + 1}</span>
                <span className="rel-tl__title">{t.title}</span>
                <span className="rel-tl__len">{mmss(t.duration)}</span>
              </ReleasePlay>
              {t.lyrics ? (
                <details className="rel-tl__lyrics">
                  <summary>가사</summary>
                  <p>{t.lyrics}</p>
                </details>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      {v.about ? (
        <section className="srel__about">
          <h2 className="label">About · Credits</h2>
          <p>{v.about}</p>
        </section>
      ) : null}
      <p className="srel__foot muted small">
        아티스트가 머스캣 스튜디오에 직접 올린 음원이에요. 권리는 아티스트에게 있어요.
      </p>
    </article>
  )
}
