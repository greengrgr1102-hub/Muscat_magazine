import Link from 'next/link'
import { SectionHeader } from '@/components/ui'
import type { ReleaseView } from '@/lib/releases'

// 아티스트 페이지 「Music」 — 스튜디오에서 직접 올린 발매 (피그마 M10)
export function ArtistMusic({ releases }: { releases: ReleaseView[] }) {
  if (!releases.length) return null
  return (
    <section className="wrap section">
      <SectionHeader
        title="Music"
        right={<span className="muted">아티스트가 직접 올린 음원 · {releases.length}</span>}
      />
      <ul className="artist-music">
        {releases.map((r) => (
          <li key={r.id}>
            <Link href={r.href} className="artist-music__link">
              <span className="artist-music__cover">
                {r.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.coverUrl} alt="" loading="lazy" />
                ) : null}
              </span>
              <strong>{r.title}</strong>
              <span className="muted small">
                {r.kindLabel} · {(r.releaseDate || '').slice(0, 4)}
              </span>
              <span className={`artist-music__price${r.price ? '' : ' is-free'}`}>
                {r.price ? `₩${r.price.toLocaleString('ko-KR')}` : '무료 받기'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
