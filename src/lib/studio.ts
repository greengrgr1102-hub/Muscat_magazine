import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'
import { getClient } from './data'
import { SESSION_COOKIE, parseSession } from './member'
import type { Artist, ArtistPost, FanLetter, Media, Member } from '@/payload-types'

// 아티스트 스튜디오 1차 — 서버 쪽 공통 도우미
export const POST_MAX = 2000
export const LETTER_MAX = 1000
export const PHOTO_MAX = 4
export const LETTERS_PER_DAY = 3

export const idOf = (v: unknown): number | null =>
  v && typeof v === 'object' ? ((v as { id?: number }).id ?? null) : typeof v === 'number' ? v : null

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** 같은 사이트에서 온 요청만 (다른 사이트가 몰래 보내는 요청 막기) */
export function sameOrigin(req: NextRequest) {
  const o = req.headers.get('origin')
  if (!o) return true
  try {
    return new URL(o).host === req.headers.get('host')
  } catch {
    return false
  }
}

/** 로그인한 회원 (라우트용) */
export async function memberFrom(req: NextRequest) {
  const s = parseSession(req.cookies.get(SESSION_COOKIE)?.value)
  if (!s) return null
  const payload = await getClient()
  const m = (await payload
    .findByID({ collection: 'members', id: s.id, depth: 0, overrideAccess: true })
    .catch(() => null)) as Member | null
  return m ? { payload, m } : null
}

/** 스튜디오 주인인 회원 → 그 아티스트 */
export async function studioFrom(req: NextRequest) {
  const w = await memberFrom(req)
  const artistId = w ? idOf(w.m.studioArtist) : null
  if (!w || !artistId) return null
  const artist = (await w.payload
    .findByID({ collection: 'artists', id: artistId, depth: 0, overrideAccess: true })
    .catch(() => null)) as Artist | null
  return artist ? { ...w, artist } : null
}

/** 글 다듬기: 앞뒤 공백, 연속 빈 줄 줄이기, 길이 자르기 */
export const cleanText = (v: unknown, max: number) =>
  String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, max)

export const displayName = (m: Pick<Member, 'name' | 'email'>) =>
  (m.name || m.email.split('@')[0]).slice(0, 40)

// ---------- 화면에 내보내는 모양 ----------
export type PostView = {
  id: number
  body: string
  createdAt: string
  images: { id: number; url: string; w?: number | null; h?: number | null; alt: string }[]
}

const imgUrl = (m: Media) => m.sizes?.large?.url || m.url || ''

export function postView(p: ArtistPost): PostView {
  const imgs = (p.images || []).filter((x): x is Media => Boolean(x && typeof x === 'object'))
  return {
    id: p.id,
    body: p.body,
    createdAt: p.createdAt,
    images: imgs.map((m) => ({
      id: m.id,
      url: imgUrl(m),
      w: m.sizes?.large?.width || m.width,
      h: m.sizes?.large?.height || m.height,
      alt: m.alt || '',
    })),
  }
}

export type LetterView = {
  id: number
  sender: number | null
  from: string
  body: string
  reply: string | null
  createdAt: string
  repliedAt: string | null
  read: boolean
  reported: boolean
  blocked: boolean
}

export function letterView(l: FanLetter): LetterView {
  return {
    id: l.id,
    sender: idOf(l.member),
    from: idOf(l.member) ? l.fromName || '팬' : '탈퇴한 회원',
    body: l.body,
    reply: l.reply || null,
    createdAt: l.createdAt,
    repliedAt: l.repliedAt || null,
    read: Boolean(l.readAt),
    reported: Boolean(l.reported),
    blocked: Boolean(l.blocked),
  }
}

/** 아티스트 페이지용: 숨기지 않은 소식 (최신순) */
export async function postsFor(artistId: number, limit = 3, page = 1) {
  const payload = await getClient()
  const r = await payload.find({
    collection: 'artist-posts',
    where: { and: [{ artist: { equals: artistId } }, { hidden: { not_equals: true } }] },
    sort: '-createdAt',
    limit,
    page,
    depth: 1,
    overrideAccess: true,
  })
  return { docs: r.docs.map(postView), total: r.totalDocs }
}

/** 이 아티스트 페이지에 주인(스튜디오)이 있는지 — 있어야 팬레터를 받을 수 있어요 */
export async function hasStudio(artistId: number) {
  const payload = await getClient()
  const r = await payload.count({
    collection: 'members',
    where: { studioArtist: { equals: artistId } },
    overrideAccess: true,
  })
  return r.totalDocs > 0
}

export const fmtDay = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }).format(d)
}

/** 지금 로그인한 회원이 스튜디오 주인이면 { member, artist } (페이지용) */
export async function currentStudio() {
  const { cookies } = await import('next/headers')
  const jar = await cookies()
  const s = parseSession(jar.get(SESSION_COOKIE)?.value)
  if (!s) return { member: null, artist: null }
  const payload = await getClient()
  const m = (await payload
    .findByID({ collection: 'members', id: s.id, depth: 0, overrideAccess: true })
    .catch(() => null)) as Member | null
  const artistId = m ? idOf(m.studioArtist) : null
  const artist = artistId
    ? ((await payload
        .findByID({ collection: 'artists', id: artistId, depth: 1, overrideAccess: true })
        .catch(() => null)) as Artist | null)
    : null
  return { member: m, artist }
}
