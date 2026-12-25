import { NextResponse } from 'next/server'
import { getClient } from '@/lib/data'
import { fillYoutube, scanArtistChannels } from '@/lib/youtube'

// 하루 한 번 Vercel 예약 실행이 불러요: 아직 YouTube 영상이 없는 곡을 하루 한도 안에서 찾아 연결해요.
// 1) 아티스트 채널에서 한꺼번에 맞추기 (싸요 — 연결된 영상이 있는 아티스트는 검색 없이, 없는 아티스트는 하루 30명까지 검색 1번씩)
// 2) 남은 시간 · 한도로 곡 하나씩 검색 (예전 방식)
export async function GET() {
  const payload = await getClient()
  const scan = await scanArtistChannels(payload, 170_000, 30)
  const fill = scan.stop === 'quota' ? null : await fillYoutube(payload, 90_000)
  return NextResponse.json({ scan, fill }, { headers: { 'Cache-Control': 'no-store' } })
}

export const maxDuration = 300
