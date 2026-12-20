import type { NextRequest } from 'next/server'
import type { Where } from 'payload'
import { followerCount } from '@/lib/releases'
import { json, memberFrom, sameOrigin } from '@/lib/studio'

// 팔로우 — GET ?artist=: 내가 팔로우 중인지 · 팔로워 수 / POST { artist }: 팔로우 켜고 끄기
// PATCH { hideName }: 팔로워 목록에서 내 이름 숨기기
export async function GET(req: NextRequest) {
  const artist = Number(req.nextUrl.searchParams.get('artist'))
  if (!Number.isInteger(artist) || artist <= 0) return json({ ok: false }, 400)
  const w = await memberFrom(req)
  const count = await followerCount(artist)
  if (!w) return json({ ok: true, following: false, count, signedIn: false })
  const r = await w.payload.count({
    collection: 'follows',
    where: { and: [{ member: { equals: w.m.id } }, { artist: { equals: artist } }] },
    overrideAccess: true,
  })
  return json({ ok: true, following: r.totalDocs > 0, count, signedIn: true, hideName: Boolean(w.m.hideName) })
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const w = await memberFrom(req)
  if (!w) return json({ ok: false, reason: 'login' }, 401)
  const b = (await req.json().catch(() => ({}))) as { artist?: number }
  const artist = Number(b.artist)
  const a = await w.payload.findByID({ collection: 'artists', id: artist, depth: 0, overrideAccess: true }).catch(() => null)
  if (!a) return json({ ok: false }, 404)
  const where: Where = { and: [{ member: { equals: w.m.id } }, { artist: { equals: artist } }] }
  const have = await w.payload.count({ collection: 'follows', where, overrideAccess: true })
  if (have.totalDocs > 0) await w.payload.delete({ collection: 'follows', where, overrideAccess: true })
  else
    await w.payload.create({
      collection: 'follows',
      data: { member: w.m.id, artist },
      overrideAccess: true,
    })
  return json({ ok: true, following: have.totalDocs === 0, count: await followerCount(artist) })
}

export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const w = await memberFrom(req)
  if (!w) return json({ ok: false }, 401)
  const b = (await req.json().catch(() => ({}))) as { hideName?: boolean }
  await w.payload.update({
    collection: 'members',
    id: w.m.id,
    data: { hideName: Boolean(b.hideName) },
    overrideAccess: true,
  })
  return json({ ok: true, hideName: Boolean(b.hideName) })
}
