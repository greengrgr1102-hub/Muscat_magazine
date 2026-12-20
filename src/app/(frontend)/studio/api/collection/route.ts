import type { NextRequest } from 'next/server'
import { releaseView } from '@/lib/releases'
import { json, memberFrom } from '@/lib/studio'
import type { Artist, CollectionItem, Release } from '@/payload-types'

// My Room 「내 컬렉션」 — 받거나 산 발매
export async function GET(req: NextRequest) {
  const w = await memberFrom(req)
  if (!w) return json({ ok: false }, 401)
  const r = await w.payload.find({
    collection: 'collection-items',
    where: { member: { equals: w.m.id } },
    sort: '-createdAt',
    limit: 100,
    depth: 2,
    overrideAccess: true,
  })
  const docs = (r.docs as CollectionItem[])
    .map((c) => {
      const rel = typeof c.release === 'object' ? (c.release as Release) : null
      const a = rel && typeof rel.artist === 'object' ? (rel.artist as Artist) : null
      if (!rel || !a || rel.hidden) return null
      const v = releaseView(rel, a.slug || String(a.id))
      return { ...v, artistName: a.name, paid: Number(c.paid) || 0, gotAt: c.createdAt }
    })
    .filter(Boolean)
  return json({ ok: true, docs })
}
