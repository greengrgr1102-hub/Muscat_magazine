import 'server-only'
import type { Payload } from 'payload'
import { parseSpotify } from '../collections/Picks'
import { trackNamesEn } from './spotify'

// 곡 하나에 맞는 YouTube 영상 찾기.
// YouTube Data API는 하루 무료 한도(10,000점, 검색 1번 = 100점, 목록 1쪽 = 1점)가 있어요. 9,500점까지만 써요.
// 한 번 찾은 영상은 곡에 저장해 두고 다시 검색하지 않아요.
const MISS_DAYS = 30
// 2026-11-21: 길이 기준을 풀었어요. 이 전에 '못 찾음'으로 표시된 곡은 다시 찾아봐요.
const RELAXED_AT = Date.parse('2026-11-21T08:00:00Z')

// YouTube 하루 한도는 미국 서부 시간 자정(한국 오후 4~5시)에 다시 채워져요. 그 날짜로 세요.
const quotaDay = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date())

// ── YouTube를 연결할 곡의 조건 (2026-12-07 정함) ──
// 1) 인터뷰 글에 연결된 아티스트  2) 지정한 아티스트(그때그때 목록에 추가)  3) 한국인(나라 KR 또는 한글 이름)  4) 일본인(나라 JP 또는 가나 이름)
// 그 밖의 곡은 YouTube를 찾지 않고 Spotify로 들려줘요. 이미 저장된 영상은 그대로 써요.
// 지정 아티스트를 늘리려면 아래 목록에 이름(영문·한글)을 더하세요.
const VIP_ARTISTS = [
  'daniel caesar', '다니엘 시저', '다니엘시저',
  'frank ocean', '프랭크 오션', '프랭크오션',
  'tyler, the creator', 'tyler the creator', '타일러 더 크리에이터', '타일러',
  'taylor swift', '테일러 스위프트', '테일러스위프트',
  'ariana grande', '아리아나 그란데', '아리아나',
  'aimyon', 'あいみょん', '아이묭',
  'fujii kaze', '藤井 風', '藤井風', '후지이 카제', '후지이카제',
  'king gnu', '킹누', '킹 누',
  'lee kang seung', '이강승',
  'yerin baek', 'baek yerin', '백예린',
  'jannabi', '잔나비',
  'hyukoh', '혁오',
  'lana del rey', '라나 델레이', '라나델레이',
]
const vipKey = (s: string) => s.toLowerCase().replace(/[\s,.'’]/g, '')
const VIP = new Set(VIP_ARTISTS.map(vipKey))
const HANGUL = /[\uac00-\ud7a3]/
const KANA = /[\u3040-\u30ff]/

/** 인터뷰 글에 연결된 아티스트 이름들 (이름·별칭) */
export async function interviewArtistNames(payload: Payload): Promise<Set<string>> {
  const out = new Set<string>()
  const arts = await payload.find({
    collection: 'articles',
    where: { type: { equals: 'interview' } },
    depth: 1,
    limit: 500,
    pagination: false,
    overrideAccess: true,
  })
  for (const a of arts.docs as { artists?: unknown[] }[]) {
    for (const x of a.artists || []) {
      if (x && typeof x === 'object') {
        const o = x as { name?: string; nameAlt?: string | null }
        for (const n of [o.name || '', ...(o.nameAlt || '').split(/[,，]/)])
          if (n.trim()) out.add(vipKey(n))
      }
    }
  }
  return out
}

/** 찾는 순서: 1 인터뷰한 사람 → 2 지정한 사람 → 3 한국인 → 4 일본인. 해당 없으면 0 */
export function youtubeRank(
  pick: { artistName?: string | null; country?: string | null },
  interviewed: Set<string>,
) {
  const names = (pick.artistName || '').split(', ').map((n) => n.trim()).filter(Boolean)
  if (names.some((n) => interviewed.has(vipKey(n)))) return 1
  if (names.some((n) => VIP.has(vipKey(n)))) return 2
  if ((pick.country || '').toUpperCase() === 'KR') return 3
  if (!pick.country && names.some((n) => HANGUL.test(n))) return 3
  if ((pick.country || '').toUpperCase() === 'JP') return 4
  if (!pick.country && names.some((n) => KANA.test(n))) return 4
  return 0
}

export function youtubeEligible(
  pick: { artistName?: string | null; country?: string | null },
  interviewed: Set<string>,
) {
  return youtubeRank(pick, interviewed) > 0
}

export function youtubeConfigured() {
  return Boolean(process.env.YOUTUBE_API_KEY?.trim())
}

type SearchItem = {
  id?: { videoId?: string }
  snippet?: { title?: string; channelTitle?: string; description?: string }
}

const norm = (s: string) => s.toLowerCase().replace(/[\s'’"「」()\[\]\-–—.,!?·:]/g, '')

/**
 * 공식 영상만 써요.
 * - 「아티스트 - Topic」 채널 (YouTube Music 공식 음원) — 채널 이름이 그 아티스트여야 해요
 * - 아티스트 본인 채널 · VEVO
 * 그리고 영상 제목에 곡 제목(한국어 또는 영어)이 들어 있어야 해요.
 * 팬 업로드·가사 영상·커버·라이브, 다른 가수의 같은 제목 곡은 버려요.
 */
type Names = { tracks: string[]; artists: string[] }

const stripParen = (t: string) => t.replace(/\s*[([（【].*?[)\]）】]/g, '')
/** 「羊文学 (양문학)」처럼 괄호에 읽기를 붙인 이름은 괄호 밖·안을 따로도 맞춰 봐요 */
const nameVariants = (names: string[]) =>
  [
    ...new Set(
      names.flatMap((n) => [n, stripParen(n).trim(), ...[...n.matchAll(/[([（【](.*?)[)\]）】]/g)].map((m) => m[1].trim())]),
    ),
  ].filter(Boolean)

function score(it: SearchItem, n: Names) {
  const ch = it.snippet?.channelTitle || ''
  const rawTitle = it.snippet?.title || ''
  const title = norm(rawTitle)
  const artists = n.artists.map(norm).filter((a) => a.length >= 2)
  const isTopic = / - Topic$/.test(ch)
  const chBase = norm(ch.replace(/ - Topic$/, '').replace(/vevo$/i, ''))
  const chIsArtist = artists.some(
    (a) =>
      chBase === a ||
      chBase === `${a}official` ||
      chBase === `official${a}` ||
      chBase.startsWith(a),
  )
  if (!chIsArtist) return -99
  const titleOk = n.tracks.some((t) => {
    const b = norm(stripParen(t)) || norm(t)
    return b.length > 0 && title.includes(b)
  })
  if (!titleOk) return -99
  let s = isTopic ? 14 : 10
  if (/official (audio|music video|video)|공식|m\/?v/i.test(rawTitle)) s += 1
  // 라이브·커버·리믹스 같은 다른 버전은 곡 제목에 그 말이 없을 때만 깎아요 (원곡 영상을 붙여야 해서)
  const VARIANT =
    /live|cover|커버|라이브|reaction|karaoke|노래방|1 ?hour|loop|sped ?up|slowed|teaser|티저|behind|비하인드|instrumental|inst\.?\)|remix|리믹스|acoustic|어쿠스틱|ver\.|version/gi
  const trackWords = new Set(n.tracks.flatMap((t) => (t.match(VARIANT) || []).map((w) => w.toLowerCase())))
  const extra = (rawTitle.match(VARIANT) || []).filter((w) => !trackWords.has(w.toLowerCase()))
  if (extra.length) s -= 6
  return s
}

/** PT3M25S → 205초 */
function isoSeconds(d?: string) {
  const m = d?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
  if (!m) return null
  return +(m[1] || 0) * 86400 + +(m[2] || 0) * 3600 + +(m[3] || 0) * 60 + +(m[4] || 0)
}

/** 영상 길이 (영상 50개까지 한 번에, 1점만 써요). 지워졌거나 비공개면 빠져요. */
async function videoSeconds(ids: string[], key: string): Promise<Map<string, number> | null> {
  if (!ids.length) return new Map()
  const url = new URL('https://www.googleapis.com/youtube/v3/videos')
  url.search = new URLSearchParams({ part: 'contentDetails', id: ids.join(','), key }).toString()
  const res = await fetch(url, { cache: 'no-store' }).catch(() => null)
  if (!res?.ok) return null
  const items =
    ((await res.json()) as { items?: { id: string; contentDetails?: { duration?: string } }[] })
      .items || []
  const out = new Map<string, number>()
  for (const it of items) {
    const sec = isoSeconds(it.contentDetails?.duration)
    if (sec !== null) out.set(it.id, sec)
  }
  return out
}

/**
 * 영상 길이가 곡과 맞는지. 쇼츠·짧은 미리보기·티저를 걸러요.
 * 곡 길이를 알면 ±15%(최소 20초)까지, 모르면 1분 이상이면 통과.
 */
function lengthOk(video: number | undefined, song: number | null | undefined) {
  if (video === undefined) return false
  if (song) return Math.abs(video - song) <= Math.max(20, song * 0.15)
  return video >= 60
}

/**
 * 느슨한 기준 — 뮤직비디오는 앞뒤 인트로·아웃트로 때문에 음원보다 꽤 길 수 있어요.
 * 공식 채널 + 제목이 맞는 영상이면, 곡보다 조금 짧거나(최대 15%) 꽤 길어도(최대 1.6배 + 90초) 받아요.
 * 쇼츠·티저처럼 1분 안 되는 영상은 여전히 버려요.
 */
function lengthLoose(video: number | undefined, song: number | null | undefined) {
  if (video === undefined || video < 60) return false
  if (!song) return true
  return video >= song * 0.85 - 20 && video <= song * 1.6 + 90
}

// 하루 한도를 「점수」로 세요 (검색 100점, 목록·영상 정보 1점). 9,500점까지 쓰고 남은 500점은 여유로 둬요.
const DAILY_UNITS = 9_500
async function useQuota(payload: Payload, units = 100) {
  const g = (await payload.findGlobal({ slug: 'youtube-usage', overrideAccess: true })) as {
    day?: string | null
    count?: number | null
  }
  const day = `u-${quotaDay()}`
  const count = g.day === day ? g.count || 0 : 0
  if (count + units > DAILY_UNITS) return false
  await payload.updateGlobal({
    slug: 'youtube-usage',
    overrideAccess: true,
    data: { day, count: count + units },
  })
  return true
}

/** 싼 호출(1점)이 많을 때 50점씩 묶어서 미리 잡아 둬요 (DB 쓰기를 줄이려고) */
function quotaPool(payload: Payload) {
  let left = 0
  return async (units = 1) => {
    if (left < units) {
      // 한도를 다 쓰면 멈춰요 (못 찾은 걸로 잘못 표시하지 않게)
      if (!(await useQuota(payload, 50))) throw new Error('quota')
      left += 50
    }
    left -= units
    return true
  }
}

export async function resolveYoutube(
  payload: Payload,
  pickId: number,
  opts: { debug?: boolean; eligible?: boolean } = {},
): Promise<{
  id: string | null
  reason?: string
  candidates?: unknown[]
  q?: string
  names?: unknown
}> {
  const pick = await payload
    .findByID({ collection: 'picks', id: pickId, depth: 0, overrideAccess: true })
    .catch(() => null)
  if (!pick) return { id: null, reason: 'not-found' }
  if (pick.youtubeId && !opts.debug) return { id: pick.youtubeId }
  const missAt = pick.youtubeMissAt ? new Date(pick.youtubeMissAt).getTime() : 0
  if (
    !opts.debug &&
    missAt &&
    missAt >= RELAXED_AT &&
    Date.now() - missAt < MISS_DAYS * 86400_000
  ) {
    return { id: null, reason: 'miss' }
  }
  const key = process.env.YOUTUBE_API_KEY?.trim()
  if (!key) return { id: null, reason: 'no-key' }
  if (!opts.eligible && !opts.debug) {
    const ok = youtubeEligible(pick, await interviewArtistNames(payload))
    if (!ok) return { id: null, reason: 'not-eligible' }
  }
  if (!(await useQuota(payload, 100))) return { id: null, reason: 'quota' }

  const artist = pick.artistName || ''
  const track = pick.track || ''
  const sid = parseSpotify(pick.spotifyUrl)?.id
  const en = sid ? await trackNamesEn(sid) : null
  const names: Names = {
    tracks: [...new Set([track, en?.track].filter(Boolean) as string[])],
    artists: nameVariants([...artist.split(', '), ...(en?.artists || [])]),
  }
  // 「topic」을 붙이면 YouTube Music 공식 음원이 위로 올라와요. 공식 음원은 영어 이름인 경우가 많아 영어 이름으로 찾아요.
  const qArtist = en?.artists[0] || stripParen(artist.split(', ')[0]).trim()
  const qTrack = stripParen(en?.track || track) || en?.track || track
  const q = `${qArtist} ${qTrack} topic`.trim()
  const url = new URL('https://www.googleapis.com/youtube/v3/search')
  url.search = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: '10',
    regionCode: 'KR',
    q,
    key,
  }).toString()
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) return { id: null, reason: `api-${res.status}` }
  const items = (((await res.json()) as { items?: SearchItem[] }).items || []).filter(
    (it) => it.id?.videoId,
  )
  const ranked = items.map((it) => ({ it, s: score(it, names) })).sort((x, y) => y.s - x.s)
  if (opts.debug) {
    return {
      id: ranked[0] && ranked[0].s >= 10 ? ranked[0].it.id!.videoId! : null,
      q,
      names,
      candidates: ranked.map((r) => ({
        s: r.s,
        title: r.it.snippet?.title,
        channel: r.it.snippet?.channelTitle,
        id: r.it.id?.videoId,
      })),
    }
  }
  // 공식 채널 영상 중에서 곡 길이와 맞는 첫 영상 (쇼츠·짧은 클립은 버려요)
  const good = ranked.filter((r) => r.s >= 10).slice(0, 6)
  const secs = good.length
    ? await videoSeconds(
        good.map((r) => r.it.id!.videoId!),
        key,
      )
    : null
  // 1차: 길이가 곡과 거의 같은 영상(공식 음원) → 2차: 길이를 넉넉하게 본 영상(뮤직비디오 등)
  const best =
    good.find((r) => (secs ? lengthOk(secs.get(r.it.id!.videoId!), en?.duration) : true)) ||
    good.find((r) => (secs ? lengthLoose(secs.get(r.it.id!.videoId!), en?.duration) : false))
  // 공식 채널 영상이 없거나 제목이 곡과 안 맞으면 쓰지 않아요 (Spotify로 재생)
  if (!best) {
    await payload.update({
      collection: 'picks',
      id: pickId,
      overrideAccess: true,
      data: { youtubeMissAt: new Date().toISOString() },
    })
    return { id: null, reason: 'no-match' }
  }
  const id = best.it.id!.videoId!
  await payload.update({
    collection: 'picks',
    id: pickId,
    overrideAccess: true,
    data: { youtubeId: id, youtubeCheckedAt: new Date().toISOString() },
  })
  return { id }
}

/** 영상이 다른 사이트에서 재생 금지(오류 101·150)일 때: 저장한 영상을 지우고 한동안 다시 찾지 않아요 */
export async function markYoutubeBad(payload: Payload, pickId: number, videoId: string) {
  const pick = await payload
    .findByID({ collection: 'picks', id: pickId, depth: 0, overrideAccess: true })
    .catch(() => null)
  if (!pick || pick.youtubeId !== videoId) return
  await payload.update({
    collection: 'picks',
    id: pickId,
    overrideAccess: true,
    data: { youtubeId: null, youtubeMissAt: new Date().toISOString() },
  })
}

/**
 * 이미 저장해 둔 영상의 길이를 곡 길이와 맞춰 봐요 (한 번에 50곡, 1점).
 * 쇼츠·짧은 클립이거나 지워진 영상이면 지워서, 다음에 들을 때 다시 찾게 해요.
 */
export async function checkSavedYoutube(payload: Payload) {
  const key = process.env.YOUTUBE_API_KEY?.trim()
  if (!key) return { checked: 0, cleared: 0, left: 0 }
  const db = payload.db as unknown as {
    drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
  }
  const { sql } = await import('@payloadcms/db-postgres')
  const rows = (
    await db.drizzle.execute(
      sql`select id, youtube_id, spotify_url from picks where youtube_id is not null and youtube_checked_at is null order by id limit 50`,
    )
  ).rows
  const left = Number(
    (
      await db.drizzle.execute(
        sql`select count(*)::int as n from picks where youtube_id is not null and youtube_checked_at is null`,
      )
    ).rows[0]?.n || 0,
  )
  if (!rows.length) return { checked: 0, cleared: 0, left: 0 }
  const secs = await videoSeconds(
    rows.map((r) => String(r.youtube_id)),
    key,
  )
  if (!secs) return { checked: 0, cleared: 0, left }
  let cleared = 0
  for (const r of rows) {
    const vid = String(r.youtube_id)
    const v = secs.get(vid)
    let ok = v !== undefined && v >= 90 // 1분 반 넘으면 그대로 믿어요
    if (!ok && v !== undefined) {
      // 짧은 영상은 곡 길이를 확인해서 비교해요 (원래 짧은 곡일 수도 있으니)
      const sid = parseSpotify(String(r.spotify_url || ''))?.id
      const en = sid ? await trackNamesEn(sid) : null
      ok = lengthOk(v, en?.duration)
    }
    const data = ok
      ? { youtubeCheckedAt: new Date().toISOString() }
      : { youtubeId: null, youtubeMissAt: null, youtubeCheckedAt: new Date().toISOString() }
    if (!ok) cleared++
    await payload.update({ collection: 'picks', id: Number(r.id), overrideAccess: true, data })
  }
  return { checked: rows.length, cleared, left: Math.max(0, left - rows.length) }
}

/**
 * 아직 영상이 없는 곡들을 한꺼번에 찾아요 (매일 Vercel 예약 실행 · 관리자가 직접 부를 때).
 * 인터뷰·아티스트 페이지가 있는 아티스트 곡 먼저, 그다음 최근에 넣은 곡부터.
 * 하루 한도(90번)를 다 쓰거나 시간이 다 되면 멈춰요.
 */
export async function fillYoutube(payload: Payload, budgetMs = 50_000) {
  const started = Date.now()
  if (!youtubeConfigured()) return { tried: 0, found: 0, missed: 0, stop: 'no-key', left: null }
  const db = payload.db as unknown as {
    drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
  }
  const { sql } = await import('@payloadcms/db-postgres')
  const rows = (
    await db.drizzle.execute(
      sql`select id, artist_name, country, picked_at, youtube_miss_at from picks where youtube_id is null`,
    )
  ).rows
  const artists = (await db.drizzle.execute(sql`select name, name_alt from artists`)).rows.flatMap(
    (a) => [String(a.name || ''), ...String(a.name_alt || '').split(/[,，]/)],
  )
  const known = new Set(artists.map((n) => n.trim().toLowerCase()).filter((n) => n.length >= 2))
  const now = Date.now()
  const interviewed = await interviewArtistNames(payload)
  const open = rows.filter((r) => {
    if (!youtubeEligible({ artistName: String(r.artist_name || ''), country: r.country ? String(r.country) : null }, interviewed)) return false
    const m = r.youtube_miss_at ? new Date(String(r.youtube_miss_at)).getTime() : 0
    return !(m && m >= RELAXED_AT && now - m < MISS_DAYS * 86400_000)
  })
  const rankOf = (r: Record<string, unknown>) =>
    youtubeRank(
      { artistName: String(r.artist_name || ''), country: r.country ? String(r.country) : null },
      interviewed,
    )
  const byRecent = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    String(b.picked_at || '').localeCompare(String(a.picked_at || ''))
  // 1 인터뷰한 사람 → 2 지정한 사람 → 3 한국인 → 4 일본인 순서로, 각각 최근에 넣은 곡부터
  const queue = open
    .filter((r) => rankOf(r) > 0)
    .sort((a, b) => rankOf(a) - rankOf(b) || byRecent(a, b))
    .map((r) => Number(r.id))
  let tried = 0
  let found = 0
  let missed = 0
  let stop: string | null = null
  // 세 곡씩 동시에 찾아요
  while (queue.length && !stop && Date.now() - started < budgetMs) {
    const batch = queue.splice(0, 3)
    const res = await Promise.all(
      batch.map((id) => resolveYoutube(payload, id, { eligible: true }).catch(() => ({ id: null, reason: 'error' }))),
    )
    for (const r of res) {
      if (
        r.reason === 'quota' ||
        r.reason === 'no-key' ||
        String(r.reason || '').startsWith('api-')
      ) {
        stop = r.reason || 'stop'
        continue
      }
      tried++
      if (r.id) found++
      else missed++
    }
  }
  return { tried, found, missed, stop, left: queue.length }
}

// ───────────────────────── 아티스트 채널로 한꺼번에 찾기 (2026-12-25) ─────────────────────────
// 곡마다 검색(100점)하면 하루 90곡이 한계라, 아티스트 단위로 찾아요.
// 1) 그 아티스트 곡 중 이미 연결된 영상이 있으면 → 그 영상의 채널(1점)을 알아내고
// 2) 없으면 「아티스트 topic」 검색 한 번(100점)으로 공식 채널을 찾아서
// 3) 그 채널에 올라온 영상 목록(50개당 1점)에서 아직 영상이 없는 곡들을 제목으로 맞춰요.
// 공식 채널(아티스트 이름이 붙은 채널 · Topic · VEVO) 영상만, 길이도 곡과 맞아야 붙여요.
// 시도한 곡에는 youtube_checked_at을 찍어 두고 30일 동안 다시 훑지 않아요
// (영상이 없는 곡에서 이 칸은 「채널에서 찾아봄」 표시로 써요).

type Upload = { id: string; title: string; channelTitle: string }
type Pool = (units?: number) => Promise<boolean>
const SCAN_DAYS = 30
// 2026-12-25 첫 버전이 찍은 확인 표시는 무시하고 다시 봐요
const SCAN_RESET_AT = Date.parse('2026-12-25T10:00:00Z')

async function ytGet<T>(path: string, params: Record<string, string>, key: string): Promise<T | null> {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`)
  url.search = new URLSearchParams({ ...params, key }).toString()
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) }).catch(() => null)
  if (!res) return null
  if (res.status === 403) throw new Error('api-403')
  if (!res.ok) return null
  return (await res.json()) as T
}

/** 영상 → 채널 (50개씩 1점) */
async function channelsOf(ids: string[], key: string, take: Pool) {
  const out = new Map<string, { channelId: string; channelTitle: string }>()
  for (let i = 0; i < ids.length; i += 50) {
    if (!(await take(1))) break
    const j = await ytGet<{ items?: { id: string; snippet?: { channelId?: string; channelTitle?: string } }[] }>(
      'videos',
      { part: 'snippet', id: ids.slice(i, i + 50).join(',') },
      key,
    )
    for (const it of j?.items || [])
      if (it.snippet?.channelId)
        out.set(it.id, { channelId: it.snippet.channelId, channelTitle: it.snippet.channelTitle || '' })
  }
  return out
}

/** 채널에 올라온 영상 목록 (최대 1,000개, 50개당 1점) */
async function uploadsOf(channelId: string, channelTitle: string, key: string, take: Pool): Promise<Upload[]> {
  if (!channelId.startsWith('UC')) return []
  const list = `UU${channelId.slice(2)}`
  const out: Upload[] = []
  let page = ''
  for (let i = 0; i < 20; i++) {
    if (!(await take(1))) break
    const j = await ytGet<{
      nextPageToken?: string
      items?: { snippet?: { title?: string; resourceId?: { videoId?: string } } }[]
    }>('playlistItems', { part: 'snippet', playlistId: list, maxResults: '50', ...(page ? { pageToken: page } : {}) }, key)
    if (!j) break
    for (const it of j.items || []) {
      const id = it.snippet?.resourceId?.videoId
      const title = it.snippet?.title || ''
      if (id && title && title !== 'Private video' && title !== 'Deleted video') out.push({ id, title, channelTitle })
    }
    if (!j.nextPageToken) break
    page = j.nextPageToken
  }
  return out
}

/** 곡 하나를 영상 목록에서 맞춰 봐요. 맞으면 영상 id */
async function matchSong(
  song: { track: string; artist: string; spotify: string },
  uploads: Upload[],
  key: string,
  take: Pool,
): Promise<string | null> {
  const pick = async (names: Names, duration: number | null | undefined) => {
    const ranked = uploads
      .map((u) => ({ u, s: score({ id: { videoId: u.id }, snippet: { title: u.title, channelTitle: u.channelTitle } }, names) }))
      .filter((r) => r.s >= 10)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
    if (!ranked.length) return null
    if (!(await take(1))) return null
    const secs = await videoSeconds(ranked.map((r) => r.u.id), key)
    if (!secs) throw new Error('api-videos')
    const best =
      ranked.find((r) => lengthOk(secs.get(r.u.id), duration)) ||
      ranked.find((r) => lengthLoose(secs.get(r.u.id), duration))
    return best?.u.id || null
  }
  const sid = parseSpotify(song.spotify)?.id
  const en = sid ? await trackNamesEn(sid) : null
  const names: Names = {
    tracks: [...new Set([song.track, en?.track].filter(Boolean) as string[])],
    artists: nameVariants([...song.artist.split(', '), ...(en?.artists || [])]),
  }
  return pick(names, en?.duration)
}

/** 「아티스트 topic」 검색 한 번(100점)으로 공식 채널 후보를 찾아요 */
async function searchArtistChannels(artist: string, key: string, payload: Payload) {
  if (!(await useQuota(payload, 100))) return null
  const first = artist.split(', ')[0]
  const j = await ytGet<{ items?: { snippet?: { channelId?: string; channelTitle?: string } }[] }>(
    'search',
    { part: 'snippet', type: 'video', maxResults: '25', regionCode: 'KR', q: `${stripParen(first).trim() || first} topic` },
    key,
  )
  const out = new Map<string, string>()
  const names = nameVariants([first]).map(norm).filter((a) => a.length >= 2)
  for (const it of j?.items || []) {
    const ch = it.snippet?.channelTitle || ''
    const base = norm(ch.replace(/ - Topic$/, '').replace(/vevo$/i, ''))
    if (it.snippet?.channelId && names.some((a) => base === a || base.startsWith(a))) out.set(it.snippet.channelId, ch)
  }
  return out
}

/**
 * 아직 영상이 없는 (조건에 맞는) 곡을 아티스트 채널에서 한꺼번에 찾아요.
 * 아티스트마다:
 *   1) 이미 연결된 영상의 채널(1점)에서 맞추고
 *   2) 그래도 남은 곡이 있으면 「아티스트 topic」 검색 1번(100점)으로 Topic 채널을 더 찾아서 맞춰요 (하루 searchArtists명까지)
 * 곡은 「맞았거나, 검색까지 해 봤는데 없을 때」만 확인 표시를 찍어요. 검색 차례를 못 받은 곡은 다음 날 다시 봐요.
 */
export async function scanArtistChannels(payload: Payload, budgetMs = 50_000, searchArtists = 0) {
  const started = Date.now()
  const key = process.env.YOUTUBE_API_KEY?.trim()
  if (!key) return { artists: 0, tried: 0, found: 0, searches: 0, stop: 'no-key', leftSongs: 0 }
  const db = payload.db as unknown as {
    drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
  }
  const { sql } = await import('@payloadcms/db-postgres')
  // 이 시각 전에 찍힌 확인 표시는 무시해요 (첫 버전이 잘못 찍은 것들을 다시 보려고)
  const since = new Date(Math.max(Date.now() - SCAN_DAYS * 86400_000, SCAN_RESET_AT)).toISOString()
  const rows = (
    await db.drizzle.execute(
      sql`select id, artist_name, track, spotify_url, country from picks
          where youtube_id is null and (youtube_checked_at is null or youtube_checked_at < ${since})`,
    )
  ).rows
  const interviewed = await interviewArtistNames(payload)
  const open = rows.filter((r) =>
    youtubeEligible({ artistName: String(r.artist_name || ''), country: r.country ? String(r.country) : null }, interviewed),
  )
  const byArtist = new Map<string, Record<string, unknown>[]>()
  for (const r of open) {
    const a = String(r.artist_name || '')
    if (a) byArtist.set(a, [...(byArtist.get(a) || []), r])
  }
  const known = new Map<string, string[]>()
  for (const r of (
    await db.drizzle.execute(sql`select artist_name, youtube_id from picks where youtube_id is not null`)
  ).rows) {
    const a = String(r.artist_name || '')
    if (byArtist.has(a)) known.set(a, [...(known.get(a) || []), String(r.youtube_id)].slice(0, 8))
  }
  // 연결된 영상이 있는 아티스트 먼저(싸요), 그다음 곡이 많은 아티스트
  const order = [...byArtist.keys()].sort(
    (x, y) => Number(known.has(y)) - Number(known.has(x)) || byArtist.get(y)!.length - byArtist.get(x)!.length,
  )
  const take = quotaPool(payload)
  const uploadsCache = new Map<string, Upload[]>()
  let artists = 0
  let tried = 0
  let found = 0
  let searches = 0
  let stop: string | null = null

  const save = async (id: number, youtubeId: string | null) => {
    const now = new Date().toISOString()
    await payload.update({
      collection: 'picks',
      id,
      overrideAccess: true,
      data: youtubeId ? { youtubeId, youtubeCheckedAt: now } : { youtubeCheckedAt: now },
    })
  }
  const uploadsFor = async (channels: Map<string, string>) => {
    const out: Upload[] = []
    for (const [cid, title] of channels) {
      if (!uploadsCache.has(cid)) uploadsCache.set(cid, await uploadsOf(cid, title, key, take))
      out.push(...uploadsCache.get(cid)!)
    }
    return out
  }
  // 곡들을 영상 목록에 맞춰 보고, 맞은 곡은 저장 · 남은 곡을 돌려줘요
  const matchAll = async (artist: string, songs: Record<string, unknown>[], uploads: Upload[]) => {
    if (!uploads.length) return songs
    const left: Record<string, unknown>[] = []
    for (let i = 0; i < songs.length; i += 4) {
      const batch = songs.slice(i, i + 4)
      const ids = await Promise.all(
        batch.map((r) =>
          matchSong({ track: String(r.track || ''), artist, spotify: String(r.spotify_url || '') }, uploads, key, take),
        ),
      )
      for (let k = 0; k < batch.length; k++) {
        if (ids[k]) {
          found++
          tried++
          await save(Number(batch[k].id), ids[k])
        } else left.push(batch[k])
      }
    }
    return left
  }

  try {
    for (const artist of order) {
      if (Date.now() - started > budgetMs) {
        stop = 'time'
        break
      }
      let songs = byArtist.get(artist)!
      const seen = new Set<string>()
      if (known.has(artist)) {
        const ch = await channelsOf(known.get(artist)!, key, take)
        const channels = new Map<string, string>()
        for (const v of ch.values()) channels.set(v.channelId, v.channelTitle)
        for (const c of channels.keys()) seen.add(c)
        songs = await matchAll(artist, songs, await uploadsFor(channels))
      }
      if (!known.has(artist) && searches >= searchArtists) continue
      if (songs.length && searches >= searchArtists) {
        // 오늘 검색 차례가 끝났어요. 남은 곡이 1~2곡이면 확인 표시(곡별 검색이 맡아요),
        // 3곡 이상이면 다음 날 「아티스트 topic」 검색 차례를 기다려요
        if (songs.length < 3)
          for (const r of songs) {
            tried++
            await save(Number(r.id), null)
          }
        artists++
        continue
      }
      if (songs.length) {
        searches++
        const res = await searchArtistChannels(artist, key, payload)
        if (res === null) {
          stop = 'quota'
          break
        }
        for (const c of seen) res.delete(c)
        songs = await matchAll(artist, songs, await uploadsFor(res))
        // 검색까지 했는데 남은 곡: 이 아티스트 채널엔 없어요 → 확인 표시 (곡별 검색이 따로 한 번 더 찾아봐요)
        for (const r of songs) {
          tried++
          await save(Number(r.id), null)
        }
      }
      artists++
    }
  } catch (e) {
    stop = String((e as Error).message || 'error')
  }
  return { artists, tried, found, searches, stop, leftSongs: Math.max(0, open.length - tried) }
}
