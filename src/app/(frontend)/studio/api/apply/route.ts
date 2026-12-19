import type { NextRequest } from 'next/server'
import { cleanText, idOf, json, memberFrom, sameOrigin } from '@/lib/studio'
import type { Artist, StudioRequest } from '@/payload-types'

// 스튜디오 신청 — GET: 내 신청 상태 / POST { artistId, email, note }: 신청
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export async function GET(req: NextRequest) {
  const w = await memberFrom(req)
  if (!w) return json({ ok: false }, 401)
  const studioId = idOf(w.m.studioArtist)
  let studio: { name: string; slug: string } | null = null
  if (studioId) {
    const a = (await w.payload
      .findByID({ collection: 'artists', id: studioId, depth: 0, overrideAccess: true })
      .catch(() => null)) as Artist | null
    if (a) studio = { name: a.name, slug: a.slug || '' }
  }
  const r = await w.payload.find({
    collection: 'studio-requests',
    where: { member: { equals: w.m.id } },
    sort: '-createdAt',
    limit: 1,
    depth: 1,
    overrideAccess: true,
  })
  const last = r.docs[0] as StudioRequest | undefined
  const artist = last && typeof last.artist === 'object' ? last.artist : null
  return json({
    ok: true,
    studio,
    request: last
      ? {
          status: last.status,
          artist: artist ? artist.name : '',
          email: last.contactEmail,
          reason: last.status === 'rejected' ? last.rejectReason || '' : '',
          createdAt: last.createdAt,
        }
      : null,
  })
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const w = await memberFrom(req)
  if (!w) return json({ ok: false, reason: 'login' }, 401)
  if (idOf(w.m.studioArtist)) return json({ ok: false, reason: 'already' }, 400)
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const artistId = Number(body.artistId)
  const email = cleanText(body.email, 200).toLowerCase()
  const note = cleanText(body.note, 500)
  if (!Number.isInteger(artistId) || artistId <= 0)
    return json({ ok: false, reason: 'artist' }, 400)
  if (!EMAIL.test(email)) return json({ ok: false, reason: 'email' }, 400)
  const artist = await w.payload
    .findByID({ collection: 'artists', id: artistId, depth: 0, overrideAccess: true })
    .catch(() => null)
  if (!artist) return json({ ok: false, reason: 'artist' }, 400)
  const pending = await w.payload.count({
    collection: 'studio-requests',
    where: { and: [{ member: { equals: w.m.id } }, { status: { equals: 'pending' } }] },
    overrideAccess: true,
  })
  if (pending.totalDocs > 0) return json({ ok: false, reason: 'pending' }, 400)
  await w.payload.create({
    collection: 'studio-requests',
    data: { member: w.m.id, artist: artistId, contactEmail: email, note, status: 'pending' },
    overrideAccess: true,
  })
  return json({ ok: true })
}
