import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { currentAdmin } from '@/lib/admin'
import { AdsenseError, adsenseConnect } from '@/lib/adsenseReport'
import { siteUrl } from '@/lib/spotify'

// 구글 로그인 후 돌아오는 곳: 애드센스 연결 정보를 저장합니다.
export async function GET(req: Request) {
  const url = new URL(req.url)
  const back = (q: string) => NextResponse.redirect(`${siteUrl()}/admin/revenue?${q}`)
  const { payload, user } = await currentAdmin()
  if (!user) return NextResponse.redirect(`${siteUrl()}/admin/login?redirect=%2Fadmin%2Frevenue`)
  const jar = await cookies()
  const state = jar.get('ads_state')?.value
  jar.delete('ads_state')
  const code = url.searchParams.get('code')
  if (!code || !state || state !== url.searchParams.get('state')) return back('e=denied')
  try {
    const r = await adsenseConnect(code)
    await payload.updateGlobal({
      slug: 'adsense-connection',
      overrideAccess: true,
      data: {
        refreshToken: r.refreshToken,
        connectedAs: r.email || '연결됨',
        account: r.account,
        connectedAt: new Date().toISOString(),
      },
    })
    return back('ok=1')
  } catch (err) {
    const kind = err instanceof AdsenseError ? err.kind : 'token'
    console.error('[adsense callback]', err instanceof Error ? err.message : err)
    return back(`e=${kind}`)
  }
}
