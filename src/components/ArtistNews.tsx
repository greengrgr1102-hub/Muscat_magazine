import Link from 'next/link'
import { SectionHeader } from './ui'
import { fmtDay, type PostView } from '@/lib/studio'

// 아티스트 페이지 「News」 — 아티스트가 스튜디오에서 직접 쓴 소식 (최신순 카드)
export function ArtistNews({
  posts,
  total,
  base,
  all = false,
}: {
  posts: PostView[]
  total: number
  base: string
  all?: boolean
}) {
  return (
    <section className="wrap section artist-news">
      <SectionHeader
        title="소식"
        right={<span className="artist-news__by">아티스트가 직접 써요</span>}
      />
      <ul className="news-cards">
        {posts.map((p) => {
          const img = p.images[0]
          return (
            <li key={p.id}>
              <Link
                href={`${base}/news/${p.id}`}
                className={`news-card${img ? '' : ' news-card--text'}`}
              >
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img.url} alt={img.alt} loading="lazy" className="news-card__thumb" />
                ) : null}
                <span className="news-card__text">
                  <span className="news-card__date">
                    {fmtDay(p.createdAt)}
                    {p.images.length > 1 ? ` · 사진 ${p.images.length}` : ''}
                  </span>
                  <span className="news-card__body">{p.body}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {!all && total > posts.length ? (
        <p className="news-more">
          <Link href={`${base}/news`}>소식 더보기 ({total})</Link>
        </p>
      ) : null}
    </section>
  )
}
