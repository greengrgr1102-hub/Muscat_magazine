import type { NextRequest } from 'next/server'
import { getClient } from '@/lib/data'
import { releaseOfSong } from '@/lib/releases'
import { json, sameOrigin } from '@/lib/studio'

// 스튜디오 곡을 재생바로 틀기 시작하면 그 발매의 「들은 횟수」 +1 (사람만, 같은 사이트에서만)
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i
export async function POST(req: NextRequest) {
  if (!sameOrigin(req) || BOT.test(req.headers.get('user-agent') || '')) return new Response(null, { status: 204 })
  const b = (await req.json().catch(() => ({}))) as { song?: number }
  const song = Number(b.song)
  if (!Number.isInteger(song) || song >= 0) return json({ ok: false }, 400)
  const id = releaseOfSong(song)
  const payload = await getClient()
  const r = await payload.findByID({ collection: 'releases', id, depth: 0, overrideAccess: true }).catch(() => null)
  if (!r || r.status !== 'published') return json({ ok: false }, 404)
  await payload.update({
    collection: 'releases',
    id,
    data: { plays: (Number(r.plays) || 0) + 1 },
    overrideAccess: true,
  })
  return json({ ok: true })
}
