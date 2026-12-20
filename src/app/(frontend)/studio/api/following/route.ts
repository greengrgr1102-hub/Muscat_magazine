import type { NextRequest } from 'next/server'
import { releaseView } from '@/lib/releases'
import { json, memberFrom } from '@/lib/studio'
import type { Artist, ArtistPost, Follow, Release } from '@/payload-types'

// My Room 「팔로우 중」 — 팔로우한 아티스트와 그 아티스트들의 새 소식 · 새 발매
export async function GET(req: NextRequest) {
  const w = await memberFrom(req)
  if (!w) return json({ ok: false }, 401)
  const f = await w.payload.find({
    collection: 'follows',
    where: { member: { equals: w.m.id } },
    sort: '-createdAt',
    limit: 200,
    depth: 1,
    overrideAccess: true,
  })
  const artists = (f.docs as Follow[])
    .map((d) => (typeof d.artist === 'object' ? (d.artist as Artist) : null))
    .filter((a): a is Artist => Boolean(a))
  const ids = artists.map((a) => a.id)
  if (!ids.length) return json({ ok: true, artists: [], feed: [], hideName: Boolean(w.m.hideName) })
  const bySlug = new Map(artists.map((a) => [a.id, a]))
  const [posts, rels] = await Promise.all([
    w.payload.find({
      collection: 'artist-posts',
      where: { and: [{ artist: { in: ids } }, { hidden: { not_equals: true } }] },
      sort: '-createdAt',
      limit: 20,
      depth: 0,
      overrideAccess: true,
    }),
    w.payload.find({
      collection: 'releases',
      where: {
        and: [{ artist: { in: ids } }, { status: { equals: 'published' } }, { hidden: { not_equals: true } }],
      },
      sort: '-createdAt',
      limit: 20,
      depth: 1,
      overrideAccess: true,
    }),
  ])
  const aOf = (v: unknown) => bySlug.get(typeof v === 'object' && v ? (v as Artist).id : (v as number))
  const feed = [
    ...(posts.docs as ArtistPost[]).map((p) => {
      const a = aOf(p.artist)
      return a
        ? {
            kind: 'post' as const,
            at: p.createdAt,
            artist: a.name,
            text: p.body.split('\n')[0].slice(0, 120),
            href: `/artists/${encodeURIComponent(a.slug || String(a.id))}/news/${p.id}`,
            cover: null as string | null,
          }
        : null
    }),
    ...(rels.docs as Release[]).map((r) => {
      const a = aOf(r.artist)
      if (!a) return null
      const v = releaseView(r, a.slug || String(a.id))
      return {
        kind: 'release' as const,
        at: r.createdAt,
        artist: a.name,
        text: `새 발매 · 「${v.title}」 ${v.kindLabel}`,
        href: v.href,
        cover: v.coverUrl,
      }
    }),
  ]
    .filter(Boolean)
    .sort((x, y) => (y!.at > x!.at ? 1 : -1))
    .slice(0, 30)
  return json({
    ok: true,
    hideName: Boolean(w.m.hideName),
    artists: artists.map((a) => ({ id: a.id, name: a.name, slug: a.slug || String(a.id) })),
    feed,
  })
}
