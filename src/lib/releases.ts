import 'server-only'
import { getClient } from './data'
import type { Artist, Media, Release } from '@/payload-types'

// 아티스트 스튜디오 발매 (밴드캠프 방식) — 화면에 내보내는 모양과 조회
export const KIND_LABEL: Record<string, string> = {
  single: '싱글',
  ep: 'EP',
  album: '앨범',
  demo: '데모 · 라이브',
}

export type TrackView = {
  title: string
  duration: number | null
  mp3: string | null
  hasWav: boolean
  lyrics: string | null
}
export type ReleaseView = {
  id: number
  title: string
  kind: string
  kindLabel: string
  releaseDate: string | null
  coverUrl: string | null
  coverId: number | null
  about: string | null
  price: number
  trackPrice: number | null
  status: 'draft' | 'published'
  plays: number
  tracks: TrackView[]
  href: string
}

/** 재생바용 곡 id — Editor's Picks 곡(양수)과 겹치지 않게 음수 */
export const songId = (releaseId: number, i: number) => -(releaseId * 100 + i + 1)
export const releaseOfSong = (id: number) => Math.floor(-id / 100)

export function releaseView(r: Release, artistSlug: string): ReleaseView {
  const cover = r.cover && typeof r.cover === 'object' ? (r.cover as Media) : null
  return {
    id: r.id,
    title: r.title,
    kind: r.kind,
    kindLabel: KIND_LABEL[r.kind] || r.kind,
    releaseDate: r.releaseDate || null,
    coverUrl: cover ? cover.sizes?.large?.url || cover.url || null : null,
    coverId: cover ? cover.id : typeof r.cover === 'number' ? r.cover : null,
    about: r.about || null,
    price: Number(r.price) || 0,
    trackPrice: r.trackPrice == null ? null : Number(r.trackPrice),
    status: r.status,
    plays: Number(r.plays) || 0,
    tracks: (r.tracks || []).map((t) => ({
      title: t.title,
      duration: t.duration == null ? null : Number(t.duration),
      mp3: t.mp3 || null,
      hasWav: Boolean(t.wav),
      lyrics: t.lyrics || null,
    })),
    href: `/artists/${encodeURIComponent(artistSlug)}/music/${r.id}`,
  }
}

/** 재생바에 넣을 곡들 */
export function songsOf(v: ReleaseView, artistName: string) {
  return v.tracks
    .map((t, i) => ({
      id: songId(v.id, i),
      track: t.title,
      artistName,
      coverUrl: v.coverUrl,
      embed: null,
      audio: t.mp3,
      href: v.href,
    }))
    .filter((s) => s.audio)
}

/** 아티스트 페이지용: 공개된 발매 (최근 발매일 순) */
export async function publishedReleases(artist: Pick<Artist, 'id' | 'slug'>) {
  const payload = await getClient()
  const r = await payload.find({
    collection: 'releases',
    where: {
      and: [
        { artist: { equals: artist.id } },
        { status: { equals: 'published' } },
        { hidden: { not_equals: true } },
      ],
    },
    sort: '-releaseDate',
    limit: 60,
    depth: 1,
    overrideAccess: true,
  })
  return (r.docs as Release[]).map((d) => releaseView(d, artist.slug || String(artist.id)))
}

export async function followerCount(artistId: number) {
  const payload = await getClient()
  const r = await payload.count({
    collection: 'follows',
    where: { artist: { equals: artistId } },
    overrideAccess: true,
  })
  return r.totalDocs
}

export const won = (n: number) => `₩${Math.round(n).toLocaleString('ko-KR')}`
export const mmss = (s: number | null) =>
  s == null || !Number.isFinite(s) ? '' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
