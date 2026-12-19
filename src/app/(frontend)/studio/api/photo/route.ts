import type { NextRequest } from 'next/server'
import { json, sameOrigin, studioFrom } from '@/lib/studio'

// 소식 사진 올리기 — 브라우저가 미리 줄여서(긴 쪽 1600px JPEG) 한 장씩 보내요 → { id, url }
const MAX_BYTES = 4_000_000

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const st = await studioFrom(req)
  if (!st) return json({ ok: false }, 401)
  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!file || typeof file === 'string') return json({ ok: false, reason: 'file' }, 400)
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return json({ ok: false, reason: 'type' }, 400)
  if (file.size > MAX_BYTES) return json({ ok: false, reason: 'size' }, 413)
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const name = `studio-${st.artist.slug || st.artist.id}-${Date.now().toString(36)}.${ext}`
  const doc = await st.payload.create({
    collection: 'media',
    data: { alt: `${st.artist.name} 소식 사진` },
    file: {
      data: Buffer.from(await file.arrayBuffer()),
      mimetype: file.type,
      name,
      size: file.size,
    },
    overrideAccess: true,
  })
  return json({ ok: true, id: doc.id, url: doc.sizes?.thumb?.url || doc.url })
}
