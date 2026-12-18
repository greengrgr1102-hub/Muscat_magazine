import { NextResponse } from 'next/server'
import { getClient } from '@/lib/data'
import { bump, bumpBy, markSeen } from '@/lib/stats'

// 브라우저가 페이지를 열 때 보내는 신호를 받아 숫자만 셉니다. (쿠키·IP 원본 저장 없음)
// 자동 방문(검색엔진·검사 도구·스크립트)은 이름으로 걸러요.
const BOT = new RegExp(
  [
    'bot', 'crawl', 'spider', 'slurp', 'preview', 'facebookexternalhit', 'embedly', 'headless',
    'lighthouse', 'vercel', 'monitor',
    // 이름에 bot이 없는 구글 도구들
    'googleother', 'google-inspectiontool', 'mediapartners', 'adsbot', 'google-read-aloud',
    'google-safety', 'apis-google', 'feedfetcher', 'google-site-verification', 'storebot', 'google-extended',
    // 그 밖의 자동 방문
    'python', 'curl', 'wget', 'httpclient', 'axios', 'node-fetch', 'undici', 'go-http', 'okhttp',
    'java/', 'scrapy', 'phantom', 'selenium', 'puppeteer', 'playwright', 'ahrefs', 'semrush',
    'yandex', 'baiduspider', 'bytespider', 'petalbot', 'gptbot', 'chatgpt', 'claude', 'anthropic',
    'perplexity', 'ccbot', 'dataforseo', 'screenshot', 'prerender',
  ].join('|'),
  'i',
)

// 운영 주소(muscat-mag.co)에서 온 신호만 셉니다. 미리보기 주소는 같은 DB를 쓰니 빼요.
function isLiveHost(req: Request) {
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').toLowerCase()
  const name = host.split(':')[0]
  return name === 'muscat-mag.co' || name.endsWith('.muscat-mag.co')
}

const skip = (why: string) => new NextResponse(null, { status: 204, headers: { 'x-mm-track': why } })

export async function POST(req: Request) {
  const ua = req.headers.get('user-agent') || ''
  if (!ua || BOT.test(ua)) return skip('bot')
  if (!isLiveHost(req)) return skip('host')
  try {
    const payload = await getClient()
    // 관리자로 로그인한 브라우저(에디터 본인)는 세지 않고, 브라우저에 「나는 빼 줘」 표시를 남기라고 알려줘요.
    const { user } = await payload.auth({ headers: req.headers }).catch(() => ({ user: null }))
    if (user) return NextResponse.json({ me: true })
    const body = (await req.json()) as {
      kind?: string
      id?: number
      key?: string
      first?: boolean
      on?: boolean
    }
    // 좋아요: 누르면 +1, 취소하면 -1 (숫자는 관리자 화면에만)
    if (body.kind === 'like' && Number.isInteger(body.id)) {
      await bumpBy(payload, `like:${body.id}`, body.on ? 1 : -1)
      return new NextResponse(null, { status: 204 })
    }
    // 앨범 좋아요: 커버 키(24자) 기준으로 +1 / -1
    if (
      body.kind === 'albumlike' &&
      typeof body.key === 'string' &&
      /^[a-z0-9]{24}$/i.test(body.key)
    ) {
      await bumpBy(payload, `albumlike:${body.key}`, body.on ? 1 : -1)
      return new NextResponse(null, { status: 204 })
    }
    // 아티스트 워들: 시작·맞힘·틀림 횟수만 (누가 했는지는 저장하지 않아요)
    if (body.kind === 'game') {
      const g = body as { mode?: string; ev?: string; first?: boolean; daily?: boolean }
      if (
        (g.mode === 'artist' || g.mode === 'album') &&
        (g.ev === 'start' || g.ev === 'win' || g.ev === 'lose')
      ) {
        const gk = [`game:${g.mode}:${g.ev}`]
        if (g.ev === 'start' && g.first) gk.push('game:players')
        if (g.ev === 'start' && g.daily === false) gk.push('game:replay')
        await bump(payload, gk)
      }
      return new NextResponse(null, { status: 204 })
    }
    const keys: string[] = []
    if (body.kind === 'page') {
      keys.push('site')
      // 방문자: 같은 기기(접속 주소+브라우저)는 하루 한 번만. 저장하는 건 날마다 바뀌는 암호화 값뿐이에요.
      const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || ''
      if (await markSeen(payload, ip, ua)) keys.push('visitors')
    } else if (
      (body.kind === 'article' || body.kind === 'pick' || body.kind === 'play') &&
      Number.isInteger(body.id)
    ) {
      keys.push(`${body.kind}:${body.id}`)
    }
    if (keys.length) await bump(payload, keys)
    return skip(keys.includes('visitors') ? 'new-visitor' : keys.length ? 'counted' : 'ignored')
  } catch {
    // 잘못된 신호는 조용히 무시해요.
  }
  return skip('error')
}
