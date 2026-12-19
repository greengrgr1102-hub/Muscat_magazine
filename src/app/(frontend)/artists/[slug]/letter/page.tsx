import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLink } from '@/components/ui'
import { getArtist } from '@/lib/data'
import { currentMember } from '@/lib/member'
import { hasStudio } from '@/lib/studio'
import { LetterForm } from './LetterForm'

type Params = Promise<{ slug: string }>
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const a = await getArtist(decodeURIComponent(slug))
  return a ? { title: `${a.name}에게 팬레터`, robots: { index: false } } : {}
}

// 팬레터 쓰기 — 스튜디오가 열린 아티스트에게만
export default async function LetterPage({ params }: { params: Params }) {
  const { slug } = await params
  const artist = await getArtist(decodeURIComponent(slug))
  if (!artist || !(await hasStudio(artist.id))) notFound()
  const member = await currentMember()
  const base = `/artists/${encodeURIComponent(artist.slug || slug)}`
  return (
    <section className="wrap letter-page">
      <ArrowLink href={base} back>
        {artist.name}
      </ArrowLink>
      <p className="label letter-page__label">Fan Letter</p>
      <h1 className="h-lg">팬레터 보내기</h1>
      <p className="muted">
        {artist.name}님과 나만 볼 수 있어요. 답장이 오면 My Room에서 알려 드려요.
      </p>
      <LetterForm
        artistId={artist.id}
        artistName={artist.name}
        back={base}
        signedIn={Boolean(member)}
        next={`${base}/letter`}
      />
    </section>
  )
}
