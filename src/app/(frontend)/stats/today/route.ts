import { timingSafeEqual } from 'node:crypto'
import type { NextRequest } from 'next/server'
import { getClient } from '@/lib/data'
import { dailySeries, kstDay } from '@/lib/stats'

// 읽기 전용 통계 API — 관리자 첫 화면 「오늘 방문자 · 페이지 보기」와 같은 숫자 (한국 시간 기준)
//   GET /stats/today               → 오늘
//   GET /stats/today?days=7        → 오늘 포함 최근 7일 (최대 31일)
// 열쇠: 환경변수 STATS_READ_KEY — 헤더 `Authorization: Bearer <열쇠>` 또는 주소 뒤 `?key=<열쇠>`.
// 관리자로 로그인한 브라우저는 열쇠 없이도 돼요. 숫자만 돌려주고 아무것도 바꾸지 않아요.
export const dynamic = 'force-dynamic'

const HEADERS = {
  'Cache-Control': 'private, no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization',
  'X-Robots-Tag': 'noindex',
}
const send = (body: unknown, status = 200) => Response.json(body, { status, headers: HEADERS })

function keyOk(req: NextRequest) {
  const want = process.env.STATS_READ_KEY
  if (!want || want.length < 16) return false
  const got =
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
    req.nextUrl.searchParams.get('key') ||
    ''
  const a = Buffer.from(got)
  const b = Buffer.from(want)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...HEADERS, 'Access-Control-Allow-Methods': 'GET, OPTIONS' } })
}

export async function GET(req: NextRequest) {
  const payload = await getClient()
  let allowed = keyOk(req)
  if (!allowed) {
    const { user } = await payload.auth({ headers: req.headers }).catch(() => ({ user: null }))
    allowed = Boolean(user && (user as { collection?: string }).collection === 'users')
  }
  if (!allowed) return send({ ok: false, error: 'unauthorized' }, 401)

  const days = Math.min(31, Math.max(1, Math.round(Number(req.nextUrl.searchParams.get('days')) || 1)))
  const [pages, people] = await Promise.all([
    dailySeries(payload, 'site', days),
    dailySeries(payload, 'visitors', days),
  ])
  const series = pages.map((p, i) => ({ day: p.day, visitors: people[i]?.count || 0, pageviews: p.count }))
  const today = series.at(-1)!
  return send({
    ok: true,
    timezone: 'Asia/Seoul',
    day: kstDay(),
    visitors: today.visitors,
    pageviews: today.pageviews,
    ...(days > 1 ? { days: series } : {}),
    generatedAt: new Date().toISOString(),
  })
}
