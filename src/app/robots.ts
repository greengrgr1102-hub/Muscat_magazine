import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/spotify'

// 검색엔진 안내: 관리자·도구 화면은 빼고 모두 수집해도 돼요.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/import',
          '/spotify',
          '/api/',
          // 정렬·필터·검색·페이지 번호가 붙은 주소는 같은 내용의 변형이라 수집하지 않아요 (서버 부담)
          '/*?sort=',
          '/*?seed=',
          '/*?q=',
          '/*?era=',
          '/*?c=',
          '/*?type=',
          '/*?tag=',
          '/*?page=',
          '/*&sort=',
          '/*&seed=',
          '/*&q=',
          '/*&era=',
          '/*&c=',
          '/*&type=',
          '/*&tag=',
          '/*&page=',
          '/search?',
        ],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  }
}
