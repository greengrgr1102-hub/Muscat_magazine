import Link from 'next/link'
import type { PickAlbum } from '@/lib/data'
import { AlbumHeart } from './AlbumHeart'

const big = (u: string) => u.replace('ab67616d00004851', 'ab67616d0000b273')
const year = (d: string | null) => (d ? String(d).slice(0, 4) : null)

/** 앨범 목록의 카드 한 칸 (커버 위에 하트) */
export function AlbumCard({ a }: { a: PickAlbum }) {
  const title = a.album || (a.firstTrack ? `「${a.firstTrack}」 수록 앨범` : '앨범')
  return (
    <li className="palb-item">
      <Link href={`/picks/albums/${a.key}`} className="palb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={big(a.cover)} alt="" loading="lazy" className="palb__cover" />
        <span className="palb__title">{title}</span>
        <span className="palb__artist">{a.artist}</span>
        <span className="palb__meta">
          {[year(a.release), `${a.n}곡 담음`].filter(Boolean).join(' · ')}
        </span>
      </Link>
      <AlbumHeart keys={a.keys?.length ? a.keys : [a.key]} title={title} variant="card" />
    </li>
  )
}
