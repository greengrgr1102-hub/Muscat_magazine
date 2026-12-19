import type { NextRequest } from 'next/server'
import { revalidatePath } from 'next/cache'
import {
  PHOTO_MAX,
  POST_MAX,
  cleanText,
  idOf,
  json,
  postView,
  sameOrigin,
  studioFrom,
} from '@/lib/studio'
import type { ArtistPost } from '@/payload-types'

// 스튜디오 소식 — POST { body, images }: 올리기 / PATCH { id, body, images }: 고치기 / DELETE ?id=: 지우기
const imageIds = (v: unknown) =>
  (Array.isArray(v) ? v : [])
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, PHOTO_MAX)

const refresh = (slug?: string | null) => {
  if (slug) {
    revalidatePath(`/artists/${slug}`)
    revalidatePath(`/artists/${encodeURIComponent(slug)}`)
  }
}

async function ownPost(st: NonNullable<Awaited<ReturnType<typeof studioFrom>>>, id: number) {
  const p = (await st.payload
    .findByID({ collection: 'artist-posts', id, depth: 0, overrideAccess: true })
    .catch(() => null)) as ArtistPost | null
  return p && idOf(p.artist) === st.artist.id ? p : null
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const st = await studioFrom(req)
  if (!st) return json({ ok: false }, 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const body = cleanText(b.body, POST_MAX)
  if (!body) return json({ ok: false, reason: 'empty' }, 400)
  const doc = await st.payload.create({
    collection: 'artist-posts',
    data: { artist: st.artist.id, author: st.m.id, body, images: imageIds(b.images) },
    overrideAccess: true,
    depth: 1,
  })
  refresh(st.artist.slug)
  return json({ ok: true, post: postView(doc as ArtistPost) })
}

export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const st = await studioFrom(req)
  if (!st) return json({ ok: false }, 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const id = Number(b.id)
  if (!(await ownPost(st, id))) return json({ ok: false }, 404)
  const body = cleanText(b.body, POST_MAX)
  if (!body) return json({ ok: false, reason: 'empty' }, 400)
  const doc = await st.payload.update({
    collection: 'artist-posts',
    id,
    data: { body, images: imageIds(b.images) },
    overrideAccess: true,
    depth: 1,
  })
  refresh(st.artist.slug)
  return json({ ok: true, post: postView(doc as ArtistPost) })
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const st = await studioFrom(req)
  if (!st) return json({ ok: false }, 401)
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!(await ownPost(st, id))) return json({ ok: false }, 404)
  await st.payload.delete({ collection: 'artist-posts', id, overrideAccess: true })
  refresh(st.artist.slug)
  return json({ ok: true })
}
