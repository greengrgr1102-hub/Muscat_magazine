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
          '/stats/',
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
      // 학습용·AI 검색용 수집기는 막아요 (서버 부담·데이터 전송량). meta-webindexer는 하루 2만 번 넘게 와서 DB를 계속 깨웠어요(2026-12-19).
      // 인스타·페이스북 링크 미리보기(facebookexternalhit)는 막지 않아요.
      {
        userAgent: [
          'GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'CCBot', 'ClaudeBot', 'anthropic-ai', 'Claude-Web',
          'PerplexityBot', 'Bytespider', 'Google-Extended', 'Applebot-Extended', 'Amazonbot', 'meta-externalagent', 'meta-webindexer',
          'FacebookBot', 'cohere-ai', 'Diffbot', 'ImagesiftBot', 'Omgilibot', 'DataForSeoBot', 'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot',
        ],
        disallow: '/',
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  }
}
