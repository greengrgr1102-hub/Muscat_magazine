import type { NextRequest } from 'next/server'
import { LETTER_MAX, cleanText, idOf, json, letterView, sameOrigin, studioFrom } from '@/lib/studio'
import type { FanLetter } from '@/payload-types'

// 스튜디오 팬레터함 — PATCH { id, action: 'read' | 'reply' | 'report' | 'block' | 'unblock', reply? }
export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const st = await studioFrom(req)
  if (!st) return json({ ok: false }, 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const id = Number(b.id)
  const l = (await st.payload
    .findByID({ collection: 'fan-letters', id, depth: 0, overrideAccess: true })
    .catch(() => null)) as FanLetter | null
  if (!l || idOf(l.artist) !== st.artist.id || l.hidden) return json({ ok: false }, 404)

  const now = new Date().toISOString()
  let data: Partial<FanLetter> = {}
  switch (b.action) {
    case 'read':
      if (l.readAt) return json({ ok: true, letter: letterView(l) })
      data = { readAt: now }
      break
    case 'reply': {
      const reply = cleanText(b.reply, LETTER_MAX)
      // 빈 답장이면 답장을 지워요
      data = reply
        ? { reply, repliedAt: now, replySeen: false, readAt: l.readAt || now }
        : { reply: null, repliedAt: null }
      break
    }
    case 'report':
      data = { reported: true }
      break
    case 'block':
    case 'unblock': {
      // 그 회원이 이 아티스트에게 보낸 편지 전체에 표시해요 (새 편지를 막는 기준)
      const memberId = idOf(l.member)
      if (!memberId) return json({ ok: false }, 400)
      await st.payload.update({
        collection: 'fan-letters',
        where: { and: [{ artist: { equals: st.artist.id } }, { member: { equals: memberId } }] },
        data: { blocked: b.action === 'block' },
        overrideAccess: true,
      })
      const fresh = (await st.payload.findByID({
        collection: 'fan-letters',
        id,
        depth: 0,
        overrideAccess: true,
      })) as FanLetter
      return json({ ok: true, letter: letterView(fresh) })
    }
    default:
      return json({ ok: false }, 400)
  }
  const doc = (await st.payload.update({
    collection: 'fan-letters',
    id,
    data,
    overrideAccess: true,
  })) as FanLetter
  return json({ ok: true, letter: letterView(doc) })
}
