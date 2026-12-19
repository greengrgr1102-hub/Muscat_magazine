import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArtistNews } from '@/components/ArtistNews'
import { ArrowLink } from '@/components/ui'
import { getArtist } from '@/lib/data'
import { postsFor } from '@/lib/studio'

type Params = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const a = await getArtist(decodeURIComponent(slug))
  return a ? { title: `${a.name} · News`, robots: { index: false, follow: true } } : {}
}

// 아티스트 소식 전체
export default async function ArtistNewsPage({ params }: { params: Params }) {
  const { slug } = await params
  const artist = await getArtist(decodeURIComponent(slug))
  if (!artist) notFound()
  const news = await postsFor(artist.id, 60)
  if (!news.total) notFound()
  const base = `/artists/${encodeURIComponent(artist.slug || slug)}`
  return (
    <>
      <section className="wrap artist-head">
        <ArrowLink href={base} back>
          {artist.name}
        </ArrowLink>
      </section>
      <ArtistNews posts={news.docs} total={news.total} base={base} all />
    </>
  )
}
