import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource/instrument-serif/400-italic.css'
import './styles.css'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { SiteAnalytics } from '@/components/SiteAnalytics'
import { ClickTracker } from '@/components/ClickTracker'
import { Onboarding } from '@/components/Onboarding'
import { PageTracker } from '@/components/Track'
import { PlaylistBar } from '@/components/PlaylistBar'
import { RoomSync } from '@/components/RoomSync'
import { getSettings } from '@/lib/data'
import { adsensePub } from '@/lib/adsense'

const SITE_DESC =
  '에디터의 귀로 고른 음악을 소개하는 인디 음악 매거진. 앨범 리뷰, 큐레이션, 인터뷰, 발매 소식.'

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings()
  // 확인 코드는 앞에 'google-site-verification=' 같은 글자가 붙어 있어도 값만 골라 써요.
  const clean = (v?: string | null) =>
    v
      ?.trim()
      .replace(/^.*verification[=:]\s*/i, '')
      .replace(/["'<>]/g, '') || undefined
  // 네이버 확인 코드도 여러 개를 같이 달아요 — 새 주소(www.muscat-mag.co) 사이트 코드는 항상 두고,
  // 관리자 화면 칸의 코드(옛 주소 사이트 등)를 더해요.
  const naver = [
    ...new Set(
      ['3c3eb6ef07fcd3fe2d41750a37d0222af4ee9eeb', clean(settings?.naverVerification)].filter(
        (x): x is string => Boolean(x),
      ),
    ),
  ]
  const pub = adsensePub(settings?.adsenseId)
  // 구글 확인 코드는 여러 개를 같이 달아요 — 옛 주소(vercel.app) 속성의 처음 코드는 항상 두고,
  // 관리자 화면 칸에 넣은 코드(새 주소 속성 등, 쉼표·줄바꿈으로 여러 개, 메타태그 통째로 붙여도 됨)를 더해요.
  const googleCodes = (v?: string | null) => {
    if (!v) return []
    const fromTags = [...v.matchAll(/content\s*=\s*["']?([\w-]{20,})/gi)].map((m) => m[1])
    if (fromTags.length) return fromTags
    return v
      .split(/[\s,]+/)
      .map((x) => x.replace(/^.*verification[=:]/i, '').replace(/["'<>]/g, ''))
      .filter((x) => /^[\w-]{20,}$/.test(x))
  }
  const google = [
    ...new Set(['ygGKovcB3KBkPdntKycyWAO1V5uEgx6ubl18dyvSHwg', ...googleCodes(settings?.googleVerification)]),
  ]
  return {
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SERVER_URL ||
        (process.env.VERCEL_PROJECT_PRODUCTION_URL
          ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
          : 'http://localhost:3000'),
    ),
    title: { default: 'Muscat Magazine — 머스캣 매거진', template: '%s — Muscat Magazine' },
    description: SITE_DESC,
    keywords: [
      '머스캣 매거진',
      'Muscat Magazine',
      '인디 음악',
      '음악 매거진',
      '앨범 리뷰',
      '인터뷰',
      '슈게이징',
    ],
    openGraph: {
      siteName: 'Muscat Magazine',
      type: 'website',
      locale: 'ko_KR',
      images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Muscat Magazine' }],
    },
    twitter: { card: 'summary_large_image', images: ['/og.png'] },
    // 탭 아이콘 — 관리자 화면과 같은 파일(public/favicon.png)을 씁니다.
    icons: {
      icon: [{ url: '/favicon.png', type: 'image/png', sizes: '512x512' }],
      apple: '/apple-icon.png',
    },
    verification: {
      google,
      other: { 'naver-site-verification': naver },
    },
    // 애드센스 사이트 소유 확인용 메타 태그
    other: pub ? { 'google-adsense-account': `ca-${pub}` } : undefined,
  }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAFAFA' },
    { media: '(prefers-color-scheme: dark)', color: '#121211' },
  ],
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const pub = adsensePub((await getSettings())?.adsenseId)
  return (
    <html lang="ko">
      <body id="top">
        <a href="#main" className="skip">
          본문으로 건너뛰기
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <PlaylistBar />
        <SiteAnalytics />
        <ClickTracker />
        <Onboarding />
        <PageTracker />
        <RoomSync />
        {pub ? (
          // 애드센스 코드 — React가 <head>로 옮겨 넣어요. 광고 위치는 애드센스 화면(자동 광고)에서 정해요.
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${pub}`}
            crossOrigin="anonymous"
          />
        ) : null}
      </body>
    </html>
  )
}
