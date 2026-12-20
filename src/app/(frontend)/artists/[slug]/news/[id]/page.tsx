import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLink } from '@/components/ui'
import { getArtist, getClient } from '@/lib/data'
import { fmtDay, idOf, postView } from '@/lib/studio'
import type { ArtistPost } from '@/payload-types'

type Params = Promise<{ slug: string; id: string }>

async function load(slugRaw: string, idRaw: string) {
  const artist = await getArtist(decodeURIComponent(slugRaw))
  const id = Number(idRaw)
  if (!artist || !Number.isInteger(id) || id <= 0) return null
  const payload = await getClient()
  const p = (await payload
    .findByID({ collection: 'artist-posts', id, depth: 1, overrideAccess: true })
    .catch(() => null)) as ArtistPost | null
  if (!p || p.hidden || idOf(p.artist) !== artist.id) return null
  return { artist, post: postView(p) }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, id } = await params
  const r = await load(slug, id)
  if (!r) return {}
  const text = r.post.body.replace(/\s+/g, ' ').slice(0, 120)
  return {
    title: `${r.artist.name} · ${fmtDay(r.post.createdAt)} 소식`,
    description: text,
    openGraph: { siteName: 'Muscat Magazine',
      title: `${r.artist.name}의 소식`,
      description: text,
      images: r.post.images[0] ? [r.post.images[0].url] : undefined,
    },
  }
}

// 소식 하나 — 공유할 수 있는 주소
export default async function NewsPostPage({ params }: { params: Params }) {
  const { slug, id } = await params
  const r = await load(slug, id)
  if (!r) notFound()
  const { artist, post } = r
  const base = `/artists/${encodeURIComponent(artist.slug || slug)}`
  return (
    <article className="wrap news-post">
      <ArrowLink href={base} back>
        {artist.name}
      </ArrowLink>
      <p className="label news-post__label">News · {fmtDay(post.createdAt)}</p>
      <p className="news-post__body">{post.body}</p>
      {post.images.length ? (
        <div className={`news-post__imgs news-post__imgs--${post.images.length}`}>
          {post.images.map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img.id}
              src={img.url}
              alt={img.alt}
              width={img.w || undefined}
              height={img.h || undefined}
              loading="lazy"
            />
          ))}
        </div>
      ) : null}
      <p className="small muted news-post__by">아티스트가 스튜디오에서 직접 쓴 소식이에요.</p>
    </article>
  )
}
