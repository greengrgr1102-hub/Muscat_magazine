import { randomInt } from 'node:crypto'
import type { NextRequest } from 'next/server'
import { getSettings } from '@/lib/data'
import { cleanText, idOf, json, memberFrom, sameOrigin } from '@/lib/studio'
import type { Artist, StudioRequest } from '@/payload-types'

// 스튜디오 신청 — GET: 내 신청 상태 / POST { artistId, sns, email?, note }: 신청
// 본인 확인: 신청하면 인증 코드가 생기고, 공식 SNS 계정으로 머스캣 인스타그램에 그 코드를 DM으로 보내요.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 헷갈리는 0·O·1·I 뺌
const newCode = () =>
  'MUSCAT-' + Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')

/** 공식 SNS: 주소(https://…) 또는 @아이디 */
function cleanSns(v: unknown) {
  const t = cleanText(v, 200).replace(/\s+/g, '')
  if (/^@[\w.]{2,40}$/.test(t)) return t
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`)
    return u.hostname.includes('.') ? u.toString() : ''
  } catch {
    return ''
  }
}

export async function GET(req: NextRequest) {
  const w = await memberFrom(req)
  if (!w) return json({ ok: false }, 401)
  const studioId = idOf(w.m.studioArtist)
  let studio: { name: string; slug: string } | null = null
  if (studioId) {
    const a = (await w.payload
      .findByID({ collection: 'artists', id: studioId, depth: 0, overrideAccess: true })
      .catch(() => null)) as Artist | null
    if (a) studio = { name: a.name, slug: a.slug || '' }
  }
  const [r, settings] = await Promise.all([
    w.payload.find({
      collection: 'studio-requests',
      where: { member: { equals: w.m.id } },
      sort: '-createdAt',
      limit: 1,
      depth: 1,
      overrideAccess: true,
    }),
    getSettings(),
  ])
  const last = r.docs[0] as StudioRequest | undefined
  const artist = last && typeof last.artist === 'object' ? last.artist : null
  return json({
    ok: true,
    studio,
    instagram: settings.instagramUrl || '',
    request: last
      ? {
          status: last.status,
          artist: artist ? artist.name : last.newArtistName || '',
          isNew: !artist,
          sns: last.snsUrl,
          code: last.status === 'pending' ? last.verifyCode || '' : '',
          reason: last.status === 'rejected' ? last.rejectReason || '' : '',
          createdAt: last.createdAt,
        }
      : null,
  })
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const w = await memberFrom(req)
  if (!w) return json({ ok: false, reason: 'login' }, 401)
  if (idOf(w.m.studioArtist)) return json({ ok: false, reason: 'already' }, 400)
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const artistId = Number(body.artistId)
  // 페이지가 없는 신인: 이름과 음악 링크를 받아 두고, 승인할 때 페이지를 만들어요
  const newName = cleanText(body.newName, 80)
  const listen = cleanText(body.listen, 300)
  const sns = cleanSns(body.sns)
  const email = cleanText(body.email, 200).toLowerCase()
  const note = cleanText(body.note, 500)
  const isNew = !(Number.isInteger(artistId) && artistId > 0)
  if (isNew && !newName) return json({ ok: false, reason: 'artist' }, 400)
  if (!sns) return json({ ok: false, reason: 'sns' }, 400)
  if (email && !EMAIL.test(email)) return json({ ok: false, reason: 'email' }, 400)
  if (listen && !/^https?:\/\/\S+\.\S+/i.test(listen))
    return json({ ok: false, reason: 'listen' }, 400)
  if (!isNew) {
    const artist = await w.payload
      .findByID({ collection: 'artists', id: artistId, depth: 0, overrideAccess: true })
      .catch(() => null)
    if (!artist) return json({ ok: false, reason: 'artist' }, 400)
  }
  const pending = await w.payload.count({
    collection: 'studio-requests',
    where: { and: [{ member: { equals: w.m.id } }, { status: { equals: 'pending' } }] },
    overrideAccess: true,
  })
  if (pending.totalDocs > 0) return json({ ok: false, reason: 'pending' }, 400)
  await w.payload.create({
    collection: 'studio-requests',
    data: {
      member: w.m.id,
      artist: isNew ? null : artistId,
      newArtistName: isNew ? newName : null,
      listenUrl: listen || null,
      snsUrl: sns,
      verifyCode: newCode(),
      contactEmail: email || null,
      note,
      status: 'pending',
    },
    overrideAccess: true,
  })
  return json({ ok: true })
}

// 확인 중인 신청 취소 (잘못 적었을 때 다시 신청하려고)
export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return json({ ok: false }, 403)
  const w = await memberFrom(req)
  if (!w) return json({ ok: false }, 401)
  await w.payload.delete({
    collection: 'studio-requests',
    where: { and: [{ member: { equals: w.m.id } }, { status: { equals: 'pending' } }] },
    overrideAccess: true,
  })
  return json({ ok: true })
}
