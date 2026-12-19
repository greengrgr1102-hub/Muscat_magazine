import type { NextRequest } from 'next/server'
import { json, memberFrom, sameOrigin } from '@/lib/studio'
import type { Artist, FanLetter } from '@/payload-types'

// My Room 「보낸 팬레터」 — GET: 목록 / POST: 새 답장 봤음 표시
export async function GET(req: NextRequest) {
  const w = await memberFrom(req)
  if (!w) return json({ ok: false }, 401)
  const r = await w.payload.find({
    collection: 'fan-letters',
    where: { and: [{ member: { equals: w.m.id } }, { hidden: { not_equals: true } }] },
    sort: '-createdAt',
    limit: 50,
    depth: 1,
    overrideAccess: true,
  })
  const docs = (r.docs as FanLetter[]).map((l) => {
    const a = typeof l.artist === 'object' ? (l.artist as Artist) : null
    return {
      id: l.id,
      artist: a ? { name: a.name, slug: a.slug || '' } : { name: '', slug: '' },
      body: l.body,
      createdAt: l.createdAt,
      read: Boolean(l.readAt),
      reply: l.reply || null,
      repliedAt: l.repliedAt || null,
      newReply: Boolean(l.reply && !l.replySeen),
    }
  })
  return json({ ok: true, docs })
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const w = await memberFrom(req)
  if (!w) return json({ ok: false }, 401)
  await w.payload.update({
    collection: 'fan-letters',
    where: {
      and: [
        { member: { equals: w.m.id } },
        { reply: { exists: true } },
        { replySeen: { not_equals: true } },
      ],
    },
    data: { replySeen: true },
    overrideAccess: true,
  })
  return json({ ok: true })
}
