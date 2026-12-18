import { getSettings } from '@/lib/data'
import { adsensePub } from '@/lib/adsense'

// /ads.txt — 이 사이트에 광고를 내보낼 수 있는 곳(구글 애드센스)을 밝혀 두는 파일.
// 사이트 설정에 애드센스 게시자 ID가 있을 때만 열려요.
export const revalidate = 3600

export async function GET() {
  const pub = adsensePub((await getSettings())?.adsenseId)
  if (!pub) return new Response('Not found\n', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  return new Response(`google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
