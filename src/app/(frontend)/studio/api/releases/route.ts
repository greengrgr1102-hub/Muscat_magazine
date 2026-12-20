import type { NextRequest } from 'next/server'
import { revalidatePath } from 'next/cache'
import { cleanText, idOf, json, sameOrigin, studioFrom } from '@/lib/studio'
import { releaseView } from '@/lib/releases'
import type { Release } from '@/payload-types'

// 스튜디오 발매 — POST: 만들기 / PATCH { id, ... }: 고치기 / DELETE ?id=: 지우기
const KINDS = ['single', 'ep', 'album', 'demo'] as const
const MAX_TRACKS = 30
// 음원 주소는 우리 Vercel Blob에 올린 것만 받아요
const blobUrl = (v: unknown) => {
  const s = String(v || '').trim()
  if (!s) return null
  try {
    const u = new URL(s)
    return u.protocol === 'https:' && u.hostname.endsWith('.blob.vercel-storage.com') ? u.toString() : null
  } catch {
    return null
  }
}
const won = (v: unknown) => {
  const n = Math.round(Number(String(v ?? '').replace(/[^\d.]/g, '')))
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 10_000_000) : 0
}

function readBody(b: Record<string, unknown>) {
  const tracks = (Array.isArray(b.tracks) ? b.tracks : [])
    .slice(0, MAX_TRACKS)
    .map((t: Record<string, unknown>) => ({
      title: cleanText(t?.title, 200),
      duration: Number.isFinite(Number(t?.duration)) ? Math.round(Number(t.duration)) : null,
      mp3: blobUrl(t?.mp3),
      wav: blobUrl(t?.wav),
      lyrics: cleanText(t?.lyrics, 6000) || null,
    }))
    .filter((t) => t.title)
  const kind = KINDS.includes(b.kind as (typeof KINDS)[number]) ? (b.kind as (typeof KINDS)[number]) : 'single'
  const d = new Date(String(b.releaseDate || ''))
  const cover = Number(b.coverId)
  return {
    title: cleanText(b.title, 200),
    kind,
    releaseDate: Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(),
    cover: Number.isInteger(cover) && cover > 0 ? cover : null,
    about: cleanText(b.about, 3000) || null,
    price: won(b.price),
    trackPrice: b.trackPrice === '' || b.trackPrice == null ? null : won(b.trackPrice),
    tracks,
    status: b.status === 'published' ? ('published' as const) : ('draft' as const),
    rights: b.rights === true,
  }
}

function check(d: ReturnType<typeof readBody>) {
  if (!d.title) return 'title'
  if (d.status === 'published') {
    if (!d.rights) return 'rights'
    if (!d.tracks.length || d.tracks.some((t) => !t.mp3)) return 'mp3'
  }
  return null
}

async function own(st: NonNullable<Awaited<ReturnType<typeof studioFrom>>>, id: number) {
  const r = (await st.payload
    .findByID({ collection: 'releases', id, depth: 0, overrideAccess: true })
    .catch(() => null)) as Release | null
  return r && idOf(r.artist) === st.artist.id ? r : null
}
const refresh = (slug?: string | null) => {
  if (slug) revalidatePath(`/artists/${encodeURIComponent(slug)}`)
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const st = await studioFrom(req)
  if (!st) return json({ ok: false }, 401)
  const d = readBody((await req.json().catch(() => ({}))) as Record<string, unknown>)
  const bad = check(d)
  if (bad) return json({ ok: false, reason: bad }, 400)
  const doc = (await st.payload.create({
    collection: 'releases',
    data: { ...d, artist: st.artist.id, author: st.m.id },
    overrideAccess: true,
    depth: 1,
  })) as Release
  refresh(st.artist.slug)
  return json({ ok: true, release: releaseView(doc, st.artist.slug || String(st.artist.id)) })
}

export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const st = await studioFrom(req)
  if (!st) return json({ ok: false }, 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const id = Number(b.id)
  if (!(await own(st, id))) return json({ ok: false }, 404)
  const d = readBody(b)
  const bad = check(d)
  if (bad) return json({ ok: false, reason: bad }, 400)
  const doc = (await st.payload.update({
    collection: 'releases',
    id,
    data: d,
    overrideAccess: true,
    depth: 1,
  })) as Release
  refresh(st.artist.slug)
  return json({ ok: true, release: releaseView(doc, st.artist.slug || String(st.artist.id)) })
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const st = await studioFrom(req)
  if (!st) return json({ ok: false }, 401)
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!(await own(st, id))) return json({ ok: false }, 404)
  // 받은 팬이 있으면 지우지 않고 숨겨요 (팬 컬렉션은 남아요)
  const got = await st.payload.count({
    collection: 'collection-items',
    where: { release: { equals: id } },
    overrideAccess: true,
  })
  if (got.totalDocs > 0)
    await st.payload.update({ collection: 'releases', id, data: { status: 'draft' }, overrideAccess: true })
  else await st.payload.delete({ collection: 'releases', id, overrideAccess: true })
  refresh(st.artist.slug)
  return json({ ok: true, kept: got.totalDocs > 0 })
}
