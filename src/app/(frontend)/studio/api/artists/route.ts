import type { NextRequest } from 'next/server'
import { getClient } from '@/lib/data'
import { json, memberFrom } from '@/lib/studio'

// 스튜디오 신청할 때 내 아티스트 페이지 찾기 (로그인 회원만)
export async function GET(req: NextRequest) {
  const w = await memberFrom(req)
  if (!w) return json({ docs: [] }, 401)
  const q = (req.nextUrl.searchParams.get('q') || '').trim().slice(0, 60)
  if (q.length < 1) return json({ docs: [] })
  const payload = await getClient()
  const r = await payload.find({
    collection: 'artists',
    where: { or: [{ name: { like: q } }, { nameAlt: { like: q } }] },
    limit: 8,
    depth: 0,
    overrideAccess: true,
    select: { name: true, slug: true },
  })
  return json({ docs: r.docs.map((a) => ({ id: a.id, name: a.name, slug: a.slug })) })
}
