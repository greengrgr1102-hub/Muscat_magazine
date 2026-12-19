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

// 아티스트 스튜디오 — 피그마 「E. 1차 버전」 PC1·PC2 모양 (위 막대 + 왼쪽 메뉴 + 회색 바탕의 흰 카드)
// 스튜디오 주인(에디터가 승인한 회원)만 들어와요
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
  const slug = encodeURIComponent(artist.slug || String(artist.id))

  return (
    <div className="studio-app">
      <header className="studio-top">
        <Link href="/" className="studio-top__logo">
          Muscat <span>Studio</span>
        </Link>
        <div className="studio-top__right">
          <span className="studio-top__who">{artist.name} · 아티스트</span>
          <Link href={`/artists/${slug}`} className="studio-pill">
            내 페이지 보기
          </Link>
        </div>
      </header>
      <div className="studio-shell">
        <aside className="studio-side">
          <nav aria-label="스튜디오 메뉴">
            <Link
              href="/studio"
              className={tab === 'posts' ? 'is-on' : ''}
              aria-current={tab === 'posts' ? 'page' : undefined}
            >
              소식
            </Link>
            <Link
              href="/studio?tab=letters"
              className={tab === 'letters' ? 'is-on' : ''}
              aria-current={tab === 'letters' ? 'page' : undefined}
            >
              팬레터 ({letterList.length})
            </Link>
          </nav>
          <p className="studio-side__later">
            다음 단계
            <br />내 페이지 · 공연 · 통계
          </p>
        </aside>
        <div className="studio-main">
          {tab === 'posts' ? (
            <StudioPosts
              artistName={artist.name}
              artistSlug={slug}
              initial={(posts.docs as ArtistPost[]).map((p) => ({
                ...postView(p),
                hidden: Boolean(p.hidden),
              }))}
            />
          ) : (
            <StudioLetters initial={letterList} />
          )}
        </div>
      </div>
    </div>
  )
}
