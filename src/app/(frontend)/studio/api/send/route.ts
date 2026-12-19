import type { NextRequest } from 'next/server'
import type { Where } from 'payload'
import {
  LETTERS_PER_DAY,
  LETTER_MAX,
  cleanText,
  displayName,
  hasStudio,
  json,
  memberFrom,
  sameOrigin,
} from '@/lib/studio'

// 팬레터 보내기 — POST { artistId, body } (로그인 회원만, 한 아티스트에게 하루 3통까지)
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const w = await memberFrom(req)
  if (!w) return json({ ok: false, reason: 'login' }, 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const artistId = Number(b.artistId)
  const body = cleanText(b.body, LETTER_MAX)
  if (!Number.isInteger(artistId) || artistId <= 0) return json({ ok: false }, 400)
  if (!body) return json({ ok: false, reason: 'empty' }, 400)
  if (!(await hasStudio(artistId))) return json({ ok: false, reason: 'closed' }, 400)

  const mine: { and: Where[] } = {
    and: [{ artist: { equals: artistId } }, { member: { equals: w.m.id } }],
  }
  const blocked = await w.payload.count({
    collection: 'fan-letters',
    where: { and: [...mine.and, { blocked: { equals: true } }] },
    overrideAccess: true,
  })
  if (blocked.totalDocs > 0) return json({ ok: false, reason: 'blocked' }, 403)
  const since = new Date(Date.now() - 86400_000).toISOString()
  const today = await w.payload.count({
    collection: 'fan-letters',
    where: { and: [...mine.and, { createdAt: { greater_than: since } }] },
    overrideAccess: true,
  })
  if (today.totalDocs >= LETTERS_PER_DAY) return json({ ok: false, reason: 'limit' }, 429)

  await w.payload.create({
    collection: 'fan-letters',
    data: { artist: artistId, member: w.m.id, fromName: displayName(w.m), body },
    overrideAccess: true,
  })
  // TODO(메일): 메일 서비스를 붙이면 여기서 아티스트에게 "팬레터가 왔어요" 메일을 보내요
  return json({ ok: true })
}
