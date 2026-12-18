import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { currentAdmin } from '@/lib/admin'
import { adsenseAuthUrl, adsenseConfigured } from '@/lib/adsenseReport'
import { siteUrl } from '@/lib/spotify'

// 관리자만: 애드센스 연결용 구글 로그인 화면으로 보냅니다.
export async function GET() {
  const { user } = await currentAdmin()
  if (!user) return NextResponse.redirect(`${siteUrl()}/admin/login?redirect=%2Fadmin%2Frevenue`)
  if (!adsenseConfigured()) return NextResponse.redirect(`${siteUrl()}/admin/revenue?e=config`)
  const state = randomBytes(16).toString('hex')
  ;(await cookies()).set('ads_state', state, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' })
  return NextResponse.redirect(adsenseAuthUrl(state))
}
