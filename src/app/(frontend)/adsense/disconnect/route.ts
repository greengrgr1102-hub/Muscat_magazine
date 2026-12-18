import { NextResponse } from 'next/server'
import { currentAdmin } from '@/lib/admin'
import { siteUrl } from '@/lib/spotify'

// 관리자만: 저장된 애드센스 연결을 지웁니다. (같은 사이트에서 보낸 요청만 받아요)
export async function POST(req: Request) {
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(siteUrl()).origin && origin !== new URL(req.url).origin) {
    return new NextResponse('forbidden', { status: 403 })
  }
  const { payload, user } = await currentAdmin()
  if (!user) return NextResponse.redirect(`${siteUrl()}/admin/login?redirect=%2Fadmin%2Frevenue`, 303)
  await payload.updateGlobal({
    slug: 'adsense-connection',
    overrideAccess: true,
    data: { refreshToken: null, connectedAs: null, account: null, connectedAt: null },
  })
  return NextResponse.redirect(`${siteUrl()}/admin/revenue?off=1`, 303)
}
