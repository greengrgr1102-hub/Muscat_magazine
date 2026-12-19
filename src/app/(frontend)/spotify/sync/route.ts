import { NextResponse, type NextRequest } from 'next/server'
import { getClient } from '@/lib/data'
import { fillFilters } from '@/lib/fillFilters'
import { fillAlbumNames, fillDebut, renameToKorean, syncPlaylist } from '@/lib/spotify'

// 일주일에 한 번(일요일) Vercel 예약 실행이 부르는 주소. 10분 안에 이미 동기화했으면 건너뛰어요.
// ?only=albums 로 부르면 앨범 이름 채우기만, ?only=filters 로 부르면 앨범 형태·나라 채우기만,
// ?only=debut 로 부르면 아티스트 데뷔작(자동) 채우기만 해요 (매일 예약 실행, 한 번에 15팀).
export async function GET(req: NextRequest) {
  const started = Date.now()
  const payload = await getClient()
  if (req.nextUrl.searchParams.get('only') === 'albums') {
    return NextResponse.json({ albums: await fillAlbumNames(payload, 50_000) })
  }
  if (req.nextUrl.searchParams.get('only') === 'filters') {
    return NextResponse.json({ filters: await fillFilters(payload, 50_000) })
  }
  if (req.nextUrl.searchParams.get('only') === 'debut') {
    // 매일 한 번 예약 실행이 15팀씩 조금씩 채워요 (한꺼번에 많이 물으면 Spotify가 하루 동안 막아요)
    const max = Math.min(40, Math.max(1, Number(req.nextUrl.searchParams.get('max')) || 15))
    return NextResponse.json({ debut: await fillDebut(payload, 50_000, max) })
  }
  const r = await syncPlaylist(payload, { minIntervalMin: 10 })
  // 곡 정보 새로 고치기가 중간에 멈춰 있으면 이어서 해요.
  const cfg = await payload.findGlobal({ slug: 'spotify-sync', overrideAccess: true })
  const info = typeof cfg.renameOffset === 'number' ? await renameToKorean(payload) : null
  // 남은 시간으로 앨범 이름 채우기
  const left = 55_000 - (Date.now() - started)
  const albums = left > 8_000 ? await fillAlbumNames(payload, Math.min(left, 20_000)) : null
  // 그래도 시간이 남으면 새 곡의 앨범 형태·나라
  const left2 = 55_000 - (Date.now() - started)
  const filters = left2 > 10_000 ? await fillFilters(payload, left2) : null
  return NextResponse.json({ sync: r, info, albums, filters })
}

// Spotify 가져오기가 도는 화면: 넉넉하게 60초까지 기다려요.
export const maxDuration = 60
