import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { NextResponse, type NextRequest } from 'next/server'
import { studioFrom } from '@/lib/studio'

// 발매 음원 올리기 — 브라우저가 Vercel Blob으로 바로 올려요 (서버 4.5MB 제한을 피해서)
// 이 주소는 ① 업로드 허락(토큰) ② 업로드 끝 알림(Vercel이 보냄) 두 번 불려요.
const AUDIO = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/vnd.wave',
  'audio/aac',
  'audio/mp4',
  'audio/x-m4a',
  'audio/flac',
  'audio/x-flac',
]

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as HandleUploadBody | null
  if (!body) return NextResponse.json({ error: 'body' }, { status: 400 })
  try {
    const res = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => {
        const st = await studioFrom(req)
        if (!st) throw new Error('스튜디오 주인만 올릴 수 있어요')
        return {
          allowedContentTypes: AUDIO,
          maximumSizeInBytes: 300 * 1024 * 1024,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ artist: st.artist.id }),
        }
      },
      onUploadCompleted: async () => {
        /* 발매를 저장할 때 주소를 같이 저장해요 */
      },
    })
    return NextResponse.json(res)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 })
  }
}
