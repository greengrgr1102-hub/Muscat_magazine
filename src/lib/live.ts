import type { Where } from 'payload'

/**
 * 예약 공개: 「공개」 상태이고 발행 시각이 지난 글만 사이트에 보여요.
 * 발행일을 미래 시각으로 두고 공개하면, 그 시각이 될 때까지 숨어 있다가 저절로 나타나요.
 */
export function liveWhere(now = new Date()): Where {
  return {
    and: [{ _status: { equals: 'published' } }, { publishedAt: { less_than_equal: now.toISOString() } }],
  }
}

export function isLive(doc: { _status?: string | null; publishedAt?: string | null } | null | undefined, now = new Date()) {
  if (!doc || doc._status !== 'published') return false
  if (!doc.publishedAt) return true
  return new Date(doc.publishedAt).getTime() <= now.getTime()
}
