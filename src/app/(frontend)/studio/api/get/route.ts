import type { NextRequest } from 'next/server'
import { getClient } from '@/lib/data'
import { idOf, json, memberFrom, sameOrigin } from '@/lib/studio'
import type { Release } from '@/payload-types'

// 발매 받기 — POST { release }: 0원 발매를 내 컬렉션에 담고 내려받을 파일 목록을 돌려줘요.
// 가격이 있는 발매는 결제가 열리기 전까지 「곧 구매할 수 있어요」.
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const w = await memberFrom(req)
  if (!w) return json({ ok: false, reason: 'login' }, 401)
  const b = (await req.json().catch(() => ({}))) as { release?: number }
  const id = Number(b.release)
  const payload = await getClient()
  const r = (await payload
    .findByID({ collection: 'releases', id, depth: 0, overrideAccess: true })
    .catch(() => null)) as Release | null
  if (!r || r.hidden) return json({ ok: false }, 404)
  const mine = await payload.find({
    collection: 'collection-items',
    where: { and: [{ member: { equals: w.m.id } }, { release: { equals: id } }] },
    limit: 1,
    overrideAccess: true,
  })
  const owned = mine.docs.length > 0
  if (!owned) {
    if (r.status !== 'published') return json({ ok: false }, 404)
    if ((Number(r.price) || 0) > 0) return json({ ok: false, reason: 'paid' }, 402)
    await payload.create({
      collection: 'collection-items',
      data: { member: w.m.id, release: id, paid: 0 },
      overrideAccess: true,
    })
  }
  return json({
    ok: true,
    artist: idOf(r.artist),
    files: (r.tracks || []).map((t, i) => ({
      n: i + 1,
      title: t.title,
      wav: t.wav || null,
      mp3: t.mp3 || null,
    })),
  })
}
