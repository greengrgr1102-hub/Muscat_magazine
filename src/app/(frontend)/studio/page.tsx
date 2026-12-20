import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getClient } from '@/lib/data'
import { releaseView } from '@/lib/releases'
import { currentStudio, displayName, fmtDay, letterView, postView } from '@/lib/studio'
import type { ArtistPost, FanLetter, Follow, Member, Release } from '@/payload-types'
import { StudioLetters } from './StudioLetters'
import { StudioMusic } from './StudioMusic'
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
  const q = (await searchParams).tab
  const tab = q === 'letters' || q === 'music' || q === 'followers' ? q : 'posts'
  const payload = await getClient()
  const [posts, letters, rels, follows] = await Promise.all([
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
    payload.find({
      collection: 'releases',
      where: { artist: { equals: artist.id } },
      sort: '-createdAt',
      limit: 100,
      depth: 1,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'follows',
      where: { artist: { equals: artist.id } },
      sort: '-createdAt',
      limit: 500,
      depth: 1,
      overrideAccess: true,
    }),
  ])
  const relDocs = rels.docs as Release[]
  const gotRows = relDocs.length
    ? await payload.find({
        collection: 'collection-items',
        where: { release: { in: relDocs.map((r) => r.id) } },
        limit: 5000,
        depth: 0,
        overrideAccess: true,
        select: { release: true },
      })
    : { docs: [] }
  const gotBy = new Map<number, number>()
  for (const g of gotRows.docs as { release: number | { id: number } }[]) {
    const id = typeof g.release === 'object' ? g.release.id : g.release
    gotBy.set(id, (gotBy.get(id) || 0) + 1)
  }
  const relList = relDocs.map((r) => ({
    ...releaseView(r, artist.slug || String(artist.id)),
    got: gotBy.get(r.id) || 0,
    wavs: (r.tracks || []).map((t) => t.wav || null),
  }))
  const fans = (follows.docs as Follow[]).map((f) => {
    const m = typeof f.member === 'object' ? (f.member as Member) : null
    return {
      id: f.id,
      name: m && !m.hideName ? displayName(m) : null,
      at: fmtDay(f.createdAt),
    }
  })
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
            <Link
              href="/studio?tab=music"
              className={tab === 'music' ? 'is-on' : ''}
              aria-current={tab === 'music' ? 'page' : undefined}
            >
              발매 · 음원
            </Link>
            <Link
              href="/studio?tab=followers"
              className={tab === 'followers' ? 'is-on' : ''}
              aria-current={tab === 'followers' ? 'page' : undefined}
            >
              팔로워 ({fans.length})
            </Link>
          </nav>
          <p className="studio-side__later">
            다음 단계
            <br />내 페이지 · 공연 · 후원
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
          ) : tab === 'letters' ? (
            <StudioLetters initial={letterList} />
          ) : tab === 'music' ? (
            <StudioMusic initial={relList} artistSlug={artist.slug || String(artist.id)} />
          ) : (
            <StudioFollowers fans={fans} />
          )}
        </div>
      </div>
    </div>
  )
}

// 팔로워 — 이름 공개가 기본, 팬이 숨기면 「비공개 팬」 (피그마 S11)
function StudioFollowers({ fans }: { fans: { id: number; name: string | null; at: string }[] }) {
  const open = fans.filter((f) => f.name).length
  return (
    <>
      <div className="studio-title">
        <h1>팔로워</h1>
      </div>
      <p className="studio-desc">
        나를 팔로우한 팬이에요. 새 소식 · 새 발매가 팬의 My Room 「팔로우 중」에 떠요.
      </p>
      <div className="studio-stats">
        <div className="studio-card studio-stat">
          <span>팔로워</span>
          <b>{fans.length.toLocaleString('ko-KR')}</b>
        </div>
        <div className="studio-card studio-stat">
          <span>이름 공개</span>
          <b>{open.toLocaleString('ko-KR')}</b>
        </div>
      </div>
      <div className="studio-card">
        {fans.length ? (
          <ul className="fan-list">
            {fans.map((f) => (
              <li key={f.id}>
                <span className={`fan-list__face${f.name ? '' : ' is-hidden'}`} aria-hidden>
                  {f.name ? f.name.slice(0, 1) : '·'}
                </span>
                <span className="fan-list__name">{f.name || '비공개 팬'}</span>
                <span className="studio-hint">{f.at} 팔로우</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="studio-hint">아직 팔로워가 없어요. 소식 · 발매를 올리면 팬이 찾아와요.</p>
        )}
      </div>
    </>
  )
}
