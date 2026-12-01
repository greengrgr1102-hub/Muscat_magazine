import { NextResponse } from 'next/server'
import { findAlbumsByKeys } from '@/lib/data'

// 좋아요한 앨범 키(브라우저에 저장된 것)로 앨범 카드 정보를 돌려줘요. 키만 받고 아무것도 저장하지 않아요.
export async function GET(req: Request) {
  const keys = (new URL(req.url).searchParams.get('keys') || '').split(',').filter(Boolean)
  const albums = await findAlbumsByKeys(keys).catch(() => [])
  return NextResponse.json({ albums }, { headers: { 'Cache-Control': 'no-store' } })
}
