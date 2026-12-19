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
        title="News"
        right={<span className="muted small">아티스트가 직접 써요</span>}
      />
      <ul className="news-cards">
        {posts.map((p) => {
          const img = p.images[0]
          return (
            <li key={p.id}>
              <Link href={`${base}/news/${p.id}`} className={`news-card${img ? '' : ' news-card--text'}`}>
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={img.url}
                    alt={img.alt}
                    loading="lazy"
                    width={img.w || undefined}
                    height={img.h || undefined}
                    className="news-card__img"
                  />
                ) : null}
                <span className="news-card__text">
                  <span className="small muted">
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
          <Link href={`${base}/news`} className="text-btn">
            소식 더보기 ({total})
          </Link>
        </p>
      ) : null}
    </section>
  )
}
