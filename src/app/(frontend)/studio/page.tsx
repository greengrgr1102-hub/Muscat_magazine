import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getClient } from '@/lib/data'
import { currentStudio, letterView, postView } from '@/lib/studio'
import type { ArtistPost, FanLetter } from '@/payload-types'
import { StudioLetters } from './StudioLetters'
import { StudioPosts } from './StudioPosts'

export const metadata: Metadata = { title: 'Studio', robots: { index: false } }
export const dynamic = 'force-dynamic'

// 아티스트 스튜디오 — 스튜디오 주인(에디터가 승인한 회원)만 들어와요
export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { member, artist } = await currentStudio()
  if (!member) redirect('/studio/login')
  if (!artist) redirect('/studio/apply')
  const tab = (await searchParams).tab === 'letters' ? 'letters' : 'posts'
  const payload = await getClient()
  const [posts, letters] = await Promise.all([
    payload.find({
      collection: 'artist-posts',
      where: { artist: { equals: artist.id } },
      sort: '-createdAt',
      limit: 100,
      depth: 1,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'fan-letters',
      where: { and: [{ artist: { equals: artist.id } }, { hidden: { not_equals: true } }] },
      sort: '-createdAt',
      limit: 200,
      depth: 0,
      overrideAccess: true,
    }),
  ])
  const letterList = (letters.docs as FanLetter[]).map(letterView)
  const unread = letterList.filter((l) => !l.read).length
  const slug = encodeURIComponent(artist.slug || String(artist.id))

  return (
    <>
      <section className="page-title wrap">
        <p className="label">Studio</p>
        <h1 className="page-title__h">
          <span className="display-lg">{artist.name}</span>
        </h1>
        <p className="muted page-title__desc">
          {tab === 'posts'
            ? '소식은 아티스트 페이지에 카드로 쌓여요. 로그인 없이 누구나 읽을 수 있어요.'
            : '편지와 답장은 보낸 분과 나만 볼 수 있어요. 답장은 안 해도 괜찮아요.'}
        </p>
        <p className="studio-head__links">
          <Link href={`/artists/${slug}`} className="text-btn">
            내 페이지 보기
          </Link>
        </p>
      </section>

      <nav className="wrap studio-tabs" aria-label="스튜디오 메뉴">
        <Link href="/studio" className={tab === 'posts' ? 'is-on' : ''} aria-current={tab === 'posts' ? 'page' : undefined}>
          소식
        </Link>
        <Link
          href="/studio?tab=letters"
          className={tab === 'letters' ? 'is-on' : ''}
          aria-current={tab === 'letters' ? 'page' : undefined}
        >
          팬레터{unread ? <span className="studio-tabs__badge">새 편지 {unread}</span> : null}
        </Link>
        <span className="studio-tabs__later small muted">내 페이지 · 공연 · 통계는 다음 단계</span>
      </nav>

      <section className="wrap studio-body">
        {tab === 'posts' ? (
          <StudioPosts initial={(posts.docs as ArtistPost[]).map((p) => ({ ...postView(p), hidden: Boolean(p.hidden) }))} />
        ) : (
          <StudioLetters initial={letterList} />
        )}
      </section>
    </>
  )
}
