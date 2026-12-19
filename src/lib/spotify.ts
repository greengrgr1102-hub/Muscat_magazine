import 'server-only'
import type { Payload } from 'payload'
import { sql } from '@payloadcms/db-postgres'
import { parseSpotify } from '../collections/Picks'
import { cleanAlbumName } from './albumName'

// Spotify 연동 — 에디터 본인 계정의 플레이리스트를 읽어 Editor's Picks로 옮깁니다.
// 필요한 환경 변수: SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET (Vercel 프로젝트 설정에서 입력)

export const SPOTIFY_SCOPES = 'playlist-read-private playlist-read-collaborative'

export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SERVER_URL) return process.env.NEXT_PUBLIC_SERVER_URL
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  return 'http://localhost:3000'
}
export const redirectUri = () => `${siteUrl()}/spotify/callback`
// 붙여넣을 때 섞여 들어간 공백·줄바꿈은 떼어냅니다.
export const clientId = () => (process.env.SPOTIFY_CLIENT_ID || '').trim()
const clientSecret = () => (process.env.SPOTIFY_CLIENT_SECRET || '').trim()
const KEY = /^[0-9a-f]{32}$/i

// 키가 없거나 형식이 이상하면 이유를 알려줍니다. 문제 없으면 null.
export function spotifyKeyProblem(): string | null {
  const id = clientId()
  const secret = clientSecret()
  if (!id || !secret) return 'Vercel에 SPOTIFY_CLIENT_ID와 SPOTIFY_CLIENT_SECRET이 아직 없어요.'
  if (!KEY.test(id))
    return id.startsWith('http')
      ? 'SPOTIFY_CLIENT_ID에 주소(URL)가 들어가 있어요. Spotify 앱 화면의 Client ID(32자리)로 바꿔 주세요.'
      : 'SPOTIFY_CLIENT_ID 형식이 이상해요. Spotify 앱 화면의 Client ID(영문·숫자 32자리)를 다시 붙여넣어 주세요.'
  if (!KEY.test(secret)) return 'SPOTIFY_CLIENT_SECRET 형식이 이상해요. 「View client secret」으로 나온 32자리 값을 다시 붙여넣어 주세요.'
  if (id.toLowerCase() === secret.toLowerCase()) return 'Client ID와 Client secret에 같은 값이 들어가 있어요. 두 값은 서로 달라요.'
  return null
}
export const spotifyConfigured = () => spotifyKeyProblem() === null

function basicAuth() {
  return 'Basic ' + Buffer.from(`${clientId()}:${clientSecret()}`).toString('base64')
}

export async function exchangeCode(code: string) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: basicAuth(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri() }),
  })
  if (!res.ok) throw new Error(`Spotify 로그인 실패 (${res.status})`)
  return (await res.json()) as { access_token: string; refresh_token: string }
}

async function refreshAccess(refreshToken: string) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: basicAuth(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
  })
  if (!res.ok) throw new Error(`Spotify 연결이 만료됐어요. /spotify 에서 다시 연결해 주세요. (${res.status})`)
  return (await res.json()) as { access_token: string; refresh_token?: string }
}

export async function spotifyMe(accessToken: string) {
  const res = await fetch('https://api.spotify.com/v1/me', { headers: { Authorization: `Bearer ${accessToken}` } })
  if (!res.ok) return null
  const me = (await res.json()) as { display_name?: string; id?: string }
  return me.display_name || me.id || null
}

export function playlistId(url?: string | null) {
  return url?.match(/playlist\/([A-Za-z0-9]+)/)?.[1] || null
}

type SpTrack = {
  id?: string
  name?: string
  type?: string
  artists?: { name: string }[]
  album?: { name?: string; release_date?: string; release_date_precision?: string; images?: { url: string }[] }
  external_urls?: { spotify?: string }
}
type SpItem = { added_at?: string; item?: SpTrack; track?: SpTrack }

class SpotifyBusy extends Error {
  until: number
  constructor(message: string, waitMs: number) {
    super(message)
    this.until = Date.now() + waitMs
  }
}

const untilLabel = (ms: number) =>
  new Date(ms).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// Spotify가 쉬라고 한 시간이 아직 안 지났으면 묻지 않아요 (계속 물으면 더 오래 막혀요).
function pausedMessage(cfg: { pausedUntil?: string | null }) {
  const t = cfg.pausedUntil ? new Date(cfg.pausedUntil).getTime() : 0
  return t > Date.now() ? `Spotify가 잠깐 쉬어 가재요. ${untilLabel(t)} 이후에 자동으로 이어서 해요.` : null
}

async function rememberPause(payload: Payload, e: unknown) {
  if (e instanceof SpotifyBusy) {
    await payload.updateGlobal({ slug: 'spotify-sync', overrideAccess: true, data: { pausedUntil: new Date(e.until).toISOString() } })
    return `Spotify가 잠깐 쉬어 가재요. ${untilLabel(e.until)} 이후에 자동으로 이어서 해요.`
  }
  return null
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Spotify가 "너무 자주 물어본다(429)"고 하면 알려준 시간만큼 기다렸다가 한 번 더 시도해요.
async function getJSON<T>(url: string, token: string, deadline: number): Promise<{ status: number; body?: T }> {
  for (let attempt = 0; attempt < 3; attempt++) {
    // 한국어 이름이 있는 곡·아티스트는 한국어로 받아요 (Spotify 앱을 한국어로 볼 때와 같은 이름).
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, 'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.5' } })
    if (res.status === 429) {
      const wait = (Number(res.headers.get('retry-after')) || 5) * 1000
      if (Date.now() + wait > deadline) throw new SpotifyBusy('Spotify가 잠깐 쉬어 가재요.', wait)
      await sleep(wait)
      continue
    }
    if (!res.ok) return { status: res.status }
    return { status: res.status, body: (await res.json()) as T }
  }
  throw new SpotifyBusy('Spotify가 잠깐 쉬어 가재요.', 60_000)
}

type ItemsPage = { items?: SpItem[]; next?: string | null; total?: number }

/** 플레이리스트 곡 목록. from 번째 곡부터 끝까지 읽어요 (처음이면 0부터 전부). */
async function playlistItems(token: string, id: string, from: number, deadline: number) {
  // 2026년 2월 Spotify API 변경으로 /items 가 새 주소예요. 혹시 안 되면 예전 /tracks 로 한 번 더 시도해요.
  for (const path of ['items', 'tracks']) {
    const base = `https://api.spotify.com/v1/playlists/${id}/${path}`
    const first = await getJSON<ItemsPage>(`${base}?limit=1`, token, deadline)
    if (!first.body) {
      if (path === 'tracks' || first.status === 401 || first.status === 429) {
        throw new Error(
          first.status === 403 || first.status === 404
            ? `플레이리스트를 읽지 못했어요 (${first.status}). 내 계정에서 만든 플레이리스트인지 확인해 주세요.`
            : `플레이리스트를 읽지 못했어요 (${first.status}).`,
        )
      }
      continue
    }
    const total = first.body.total ?? 0
    const start = Math.min(Math.max(0, from), Math.max(0, total - 1))
    const out: SpItem[] = []
    let url: string | null = `${base}?limit=50&offset=${start}`
    while (url) {
      const page: { status: number; body?: ItemsPage } = await getJSON<ItemsPage>(url, token, deadline)
      if (!page.body) throw new Error(`플레이리스트를 읽지 못했어요 (${page.status}).`)
      out.push(...(page.body.items || []))
      url = page.body.next || null
    }
    return { items: out, total }
  }
  return { items: [] as SpItem[], total: 0 }
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/** 플레이리스트에 새로 추가된 곡만 Editor's Picks로 만듭니다. 이미 있는 곡은 건너뛰어요. */
export async function syncPlaylist(payload: Payload, { minIntervalMin = 0 } = {}) {
  const cfg = await payload.findGlobal({ slug: 'spotify-sync', overrideAccess: true })
  if (!spotifyConfigured() || !cfg.refreshToken) return { skipped: 'not-connected' as const }
  const pid = playlistId(cfg.playlistUrl)
  if (!pid) return { skipped: 'no-playlist' as const }
  if (minIntervalMin && cfg.lastSyncedAt && Date.now() - new Date(cfg.lastSyncedAt).getTime() < minIntervalMin * 60_000) {
    return { skipped: 'recent' as const }
  }
  const paused = pausedMessage(cfg)
  if (paused) return { error: paused }

  let added = 0
  let message = ''
  const started = Date.now()
  const BUDGET_MS = 40_000 // 한 번에 너무 오래 걸리면 끊기므로, 40초 안에서 가져오고 나머지는 다음에 이어서
  try {
    const tok = await refreshAccess(cfg.refreshToken)
    // 지난번에 끝까지 본 곳 조금 앞부터 읽어요. 처음이거나 기록이 없으면, 이미 가져온 곡 수를 보고 판단해요.
    const picksCount = (await payload.count({ collection: 'picks', overrideAccess: true })).totalDocs
    const seen = typeof cfg.scannedCount === 'number' ? cfg.scannedCount : picksCount
    const from = Math.max(0, seen - 50)
    const { items, total } = await playlistItems(tok.access_token, pid, from, started + 50_000)
    const artists = (await payload.find({ collection: 'artists', limit: 1000, depth: 0, overrideAccess: true })).docs
    // 이미 있는 곡 목록을 한 번에 불러와서 비교합니다.
    const existing = await payload.find({
      collection: 'picks',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { spotifyUrl: true, track: true, artistName: true, album: true },
    })
    const have = new Set(
      existing.docs.map((d) => parseSpotify((d as { spotifyUrl?: string }).spotifyUrl || '')?.id).filter(Boolean) as string[],
    )
    // 같은 곡이 앨범의 다른 판(재발매·리마스터 등)으로 또 올라와 있으면 하나만 남겨요: 같은 아티스트 + 같은 제목 + 같은 앨범
    const sameKey = (track?: string | null, artist?: string | null, album?: string | null) =>
      [track, (artist || '').split(',')[0], album].map((x) => norm(x || '')).join('|')
    const haveSame = new Set(
      existing.docs.map((d) => {
        const x = d as { track?: string | null; artistName?: string | null; album?: string | null }
        return sameKey(x.track, x.artistName, x.album)
      }),
    )
    const todo = items
      .map((it) => ({ it, t: it.item || it.track }))
      .filter(({ t }) => t?.id && (!t.type || t.type === 'track') && !have.has(t.id))
    let left = 0
    for (let i = 0; i < todo.length; i++) {
      if (Date.now() - started > BUDGET_MS) {
        left = todo.length - i
        break
      }
      const { it, t } = todo[i]
      if (!t?.id || have.has(t.id)) continue
      have.add(t.id)
      const key = sameKey(t.name, (t.artists || [])[0]?.name, cleanAlbumName(t.album?.name))
      if (t.album?.name && haveSame.has(key)) continue
      haveSame.add(key)
      const names = (t.artists || []).map((a) => a.name)
      const match = artists.find((a) =>
        names.some((n) => norm(n) === norm(a.name) || (a.nameAlt && norm(a.nameAlt).includes(norm(n)))),
      )
      await payload.create({
        collection: 'picks',
        overrideAccess: true,
        data: {
          spotifyUrl: `https://open.spotify.com/track/${t.id}`,
          track: t.name,
          artistName: names.join(', ') || 'Unknown',
          coverUrl: t.album?.images?.[0]?.url,
          album: cleanAlbumName(t.album?.name),
          releaseDate: releaseOf(t),
          pickedAt: it.added_at || new Date().toISOString(),
          artist: match?.id,
        },
      })
      added++
    }
    message = left
      ? `새 곡 ${added}곡을 가져왔어요. 곡이 많아서 ${left}곡은 남았어요 — 「지금 가져오기」를 한 번 더 누르면 이어서 가져와요.`
      : added
        ? `새 곡 ${added}곡을 가져왔어요.`
        : '새로 추가된 곡이 없어요.'
    await payload.updateGlobal({
      slug: 'spotify-sync',
      overrideAccess: true,
      data: {
        // 남은 곡이 있으면 다음 자동 확인 때 바로 이어서 가져오도록 시각을 비워 둡니다.
        lastSyncedAt: left ? null : new Date().toISOString(),
        ...(left ? {} : { scannedCount: total }),
        lastResult: message,
        ...(tok.refresh_token ? { refreshToken: tok.refresh_token } : {}),
      },
    })
  } catch (e) {
    const busy = await rememberPause(payload, e)
    if (busy) return { error: busy }
    message = e instanceof Error ? e.message : '동기화 중 문제가 생겼어요.'
    await payload.updateGlobal({
      slug: 'spotify-sync',
      overrideAccess: true,
      data: { lastSyncedAt: new Date().toISOString(), lastResult: `오류: ${message}` },
    })
    return { error: message }
  }
  return { added, message }
}


const HANGUL = /[\uac00-\ud7a3]/

// 발매일: 일 단위까지 있으면 '2019-07-12', 월까지면 '2019-07', 연도만 있으면 '2019'
function releaseOf(t: SpTrack) {
  const d = t.album?.release_date
  if (!d) return undefined
  const p = t.album?.release_date_precision
  return p === 'year' ? d.slice(0, 4) : p === 'month' ? d.slice(0, 7) : d
}

/**
 * 이미 가져온 곡의 이름을 Spotify의 한국어 이름으로 바꿔요.
 * 플레이리스트를 처음부터 끝까지 다시 읽되, 한 번에 40초씩 나눠서 진행하고 어디까지 했는지 기억해요.
 * 한국어 이름이 따로 없는 곡(영어·일본어 곡 등)은 그대로 둬요.
 */
export async function renameToKorean(payload: Payload) {
  const cfg = await payload.findGlobal({ slug: 'spotify-sync', overrideAccess: true })
  if (!spotifyConfigured() || !cfg.refreshToken) return { error: 'Spotify 연결이 필요해요.' }
  const pid = playlistId(cfg.playlistUrl)
  if (!pid) return { error: '먼저 플레이리스트 링크를 저장해 주세요.' }
  const paused = pausedMessage(cfg)
  if (paused) return { error: paused }
  const started = Date.now()
  const deadline = started + 40_000
  let offset = typeof cfg.renameOffset === 'number' ? cfg.renameOffset : 0
  let changed = typeof cfg.renameChanged === 'number' ? cfg.renameChanged : 0
  try {
    const tok = await refreshAccess(cfg.refreshToken)
    const all = await payload.find({
      collection: 'picks',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { spotifyUrl: true, track: true, artistName: true, album: true, releaseDate: true },
    })
    type Mine = { id: number; spotifyUrl: string; track?: string | null; artistName: string; album?: string | null; releaseDate?: string | null }
    const byId = new Map<string, Mine>()
    for (const d of all.docs as Mine[]) {
      const sid = parseSpotify(d.spotifyUrl)?.id
      if (sid) byId.set(sid, d)
    }
    let total = 0
    let finished = false
    const bulk: { id: number; album: string | null; rel: string | null }[] = []
    const db = payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }
    for (const path of ['items', 'tracks']) {
      const base = `https://api.spotify.com/v1/playlists/${pid}/${path}`
      const first = await getJSON<ItemsPage>(`${base}?limit=1`, tok.access_token, deadline)
      if (!first.body) {
        if (path === 'tracks') throw new Error(`플레이리스트를 읽지 못했어요 (${first.status}).`)
        continue
      }
      total = first.body.total ?? 0
      while (offset < total && Date.now() < deadline - 3000) {
        const page = await getJSON<ItemsPage>(`${base}?limit=50&offset=${offset}`, tok.access_token, deadline)
        if (!page.body) throw new Error(`플레이리스트를 읽지 못했어요 (${page.status}).`)
        const items = page.body.items || []
        for (const it of items) {
          const t = it.item || it.track
          if (!t?.id) continue
          const mine = byId.get(t.id)
          if (!mine) continue
          const names = (t.artists || []).map((a) => a.name).join(', ')
          const data: { track?: string; artistName?: string } = {}
          // 새 이름에 한글이 있고, 지금 이름에는 없을 때만 바꿔요.
          if (t.name && HANGUL.test(t.name) && !HANGUL.test(mine.track || '') && t.name !== mine.track) data.track = t.name
          if (names && HANGUL.test(names) && !HANGUL.test(mine.artistName) && names !== mine.artistName) data.artistName = names
          const albumName = cleanAlbumName(t.album?.name)
          const rel = releaseOf(t)
          // 앨범·발매일은 한 페이지(50곡)씩 모아서 한 번에 저장 (하나씩 저장하면 느려서 하루에 몇백 곡밖에 못 채움)
          if ((albumName && albumName !== mine.album) || (rel && rel !== mine.releaseDate)) {
            bulk.push({ id: mine.id, album: albumName || mine.album || null, rel: rel || mine.releaseDate || null })
            mine.album = albumName || mine.album
            mine.releaseDate = rel || mine.releaseDate
          }
          if (data.track || data.artistName) {
            await payload.update({ collection: 'picks', id: mine.id, overrideAccess: true, data })
            changed++
          }
        }
        if (bulk.length) {
          await db.drizzle.execute(sql`
            update picks as p set album = v.album, release_date = v.rel
            from (values ${sql.join(
              bulk.map((b) => sql`(${b.id}::int, ${b.album}::varchar, ${b.rel}::varchar)`),
              sql`, `,
            )}) as v(id, album, rel)
            where p.id = v.id`)
          bulk.length = 0
        }
        offset += items.length || 50
        if (!items.length) break
      }
      finished = offset >= total
      break
    }
    const message = finished
      ? `곡 정보 새로 고치기를 마쳤어요. (한국어 이름으로 바꾼 곡 ${changed}곡, 앨범·발매일도 채웠어요)`
      : `${Math.min(offset, total).toLocaleString()} / ${total.toLocaleString()}곡 확인했어요. 한 번 더 누르면 이어서 해요.`
    await payload.updateGlobal({
      slug: 'spotify-sync',
      overrideAccess: true,
      data: {
        renameOffset: finished ? null : offset,
        renameChanged: finished ? null : changed,
        ...(tok.refresh_token ? { refreshToken: tok.refresh_token } : {}),
      },
    })
    return { ok: message, finished }
  } catch (e) {
    const busy = await rememberPause(payload, e)
    await payload.updateGlobal({
      slug: 'spotify-sync',
      overrideAccess: true,
      data: { renameOffset: offset, renameChanged: changed },
    })
    return { error: busy || (e instanceof Error ? e.message : '곡 정보를 고치는 중 문제가 생겼어요.') }
  }
}

// ---------- 앨범 이름 채우기 (Spotify 공개 곡 페이지에서) ----------
// API 요청 제한에 걸려도 앨범 이름을 채울 수 있게, 누구나 보는 곡 페이지(open.spotify.com/track/…)의
// 미리보기 정보(og:description = "아티스트 · 앨범 · 노래 · 연도")를 읽어요.
// 같은 커버를 쓰는 곡들은 같은 앨범이라, 앨범마다 한 곡만 읽고 나머지 곡에도 같이 넣어요.
const decodeHtml = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))

export function metaOf(html: string, prop: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)="${prop}"[^>]+content="([^"]*)"`, 'i')
  const m = html.match(re) || html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${prop}"`, 'i'))
  return m ? decodeHtml(m[1]) : null
}

async function albumFromTrackPage(trackId: string): Promise<{ album: string; release?: string } | 'busy' | null> {
  const res = await fetch(`https://open.spotify.com/track/${trackId}`, {
    headers: {
      'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.5',
      'User-Agent': 'Mozilla/5.0 (compatible; MuscatMagazineBot/1.0; +https://muscat-magazine.vercel.app)',
    },
    cache: 'no-store',
  })
  if (res.status === 429) return 'busy'
  if (!res.ok) return null
  const html = await res.text()
  const desc = metaOf(html, 'og:description')
  if (!desc) return null
  const parts = desc.split(' · ').map((p) => p.trim())
  // "아티스트 · 앨범 · 노래 · 2010" → 끝에서 세 번째가 앨범 (아티스트 이름에 쉼표가 있어도 안전)
  const album = parts.length >= 4 ? parts[parts.length - 3] : parts.length >= 2 ? parts[1] : null
  if (!album) return null
  const rel = metaOf(html, 'music:release_date') || undefined
  return { album: cleanAlbumName(album) || album, release: rel ? rel.slice(0, 10) : undefined }
}

export async function fillAlbumNames(payload: Payload, budgetMs = 45_000) {
  const deadline = Date.now() + budgetMs
  const db = payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }
  const todo = (
    await db.drizzle.execute(sql`
      select right(cover_url, 24) as key, min(spotify_url) as url
      from picks
      where cover_url like 'https://%/image/%'
      group by right(cover_url, 24)
      having max(album) is null
      limit 1500`)
  ).rows.map((r) => ({ key: String(r.key), id: parseSpotify(String(r.url))?.id }))
  let done = 0
  let failed = 0
  let busy = false
  let i = 0
  const worker = async () => {
    while (i < todo.length && !busy && Date.now() < deadline - 4000) {
      const t = todo[i++]
      if (!t.id) {
        failed++
        continue
      }
      try {
        const r = await albumFromTrackPage(t.id)
        if (r === 'busy') {
          busy = true
          break
        }
        if (!r) {
          failed++
          continue
        }
        await db.drizzle.execute(sql`
          update picks set album = ${r.album}, release_date = coalesce(release_date, ${r.release ?? null}::varchar)
          where right(cover_url, 24) = ${t.key} and album is null`)
        done++
      } catch {
        failed++
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
  const left = Math.max(0, todo.length - done - failed)
  return {
    done,
    failed,
    left,
    message: busy
      ? `앨범 ${done}개 이름을 채웠어요. Spotify가 잠깐 쉬어 가재서 멈췄어요. 조금 뒤 다시 눌러 주세요.`
      : left
        ? `앨범 ${done}개 이름을 채웠어요. 남은 앨범 ${left}개 — 한 번 더 누르면 이어서 해요.`
        : `앨범 이름 채우기를 마쳤어요. (이번에 ${done}개${failed ? `, 못 찾은 앨범 ${failed}개` : ''})`,
  }
}

/** Spotify 공개 곡 페이지에서 영어 이름 읽기 (YouTube 공식 음원은 영어 제목인 경우가 많아서) */
export async function trackNamesEn(trackId: string): Promise<{ track: string; artists: string[]; duration: number | null } | null> {
  try {
    const res = await fetch(`https://open.spotify.com/track/${trackId}`, {
      headers: {
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent': 'Mozilla/5.0 (compatible; MuscatMagazineBot/1.0; +https://muscat-magazine.vercel.app)',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return null
    const html = await res.text()
    const title = metaOf(html, 'og:title')
    const desc = metaOf(html, 'og:description')
    if (!title || !desc) return null
    const parts = desc.split(' · ').map((p) => p.trim())
    const artistPart = parts.length >= 4 ? parts.slice(0, parts.length - 3).join(' · ') : parts[0]
    const dur = Number(metaOf(html, 'music:duration'))
    return { track: title, artists: artistPart.split(', ').filter(Boolean), duration: dur > 0 ? dur : null }
  } catch {
    return null
  }
}

// ---------- 데뷔작 (자동) ----------
type SpAlbumLite = {
  name?: string
  artists?: { id?: string }[]
  release_date?: string
  album_type?: string
  images?: { url: string }[]
}

/** '2017' → '2017-01-01', '2017-05' → '2017-05-01' (비교용) */
const fullDate = (d?: string) => (d ? (d.length === 4 ? `${d}-01-01` : d.length === 7 ? `${d}-01` : d) : '9999-12-31')
const coverKey = (u?: string) => {
  const m = u?.match(/\/image\/([a-z0-9]+)$/i)
  return m && m[1].length >= 24 ? m[1].slice(-24) : null
}

/**
 * 아티스트마다 Spotify 발매 목록(앨범·싱글)에서 가장 이른 것을 데뷔작으로 넣어요.
 * 아티스트 ID는 그 아티스트에 연결된 곡의 첫 번째 아티스트에서 가져와요.
 * 한 번 확인한 아티스트는 「확인한 날」이 있어서 다시 묻지 않아요(비우면 다시 찾음).
 */
export async function fillDebut(payload: Payload, budgetMs = 45_000, maxArtists = 15) {
  const started = Date.now()
  const deadline = started + budgetMs
  const cfg = await payload.findGlobal({ slug: 'spotify-sync', overrideAccess: true })
  if (!spotifyConfigured() || !cfg.refreshToken) return { message: 'Spotify가 연결돼 있지 않아요.' }
  const paused = pausedMessage(cfg)
  if (paused) return { message: paused }
  const todo = await payload.find({
    collection: 'artists',
    where: { debutCheckedAt: { exists: false } },
    limit: maxArtists,
    depth: 0,
    overrideAccess: true,
    select: { name: true, spotifyArtistId: true },
  })
  let done = 0
  let found = 0
  const missed: string[] = []
  try {
    const tok = await refreshAccess(cfg.refreshToken)
    for (const a of todo.docs) {
      if (Date.now() > deadline - 6_000) break
      let aid = a.spotifyArtistId || null
      if (!aid) {
        // 이 아티스트에 연결된 곡 하나(피처링 아닌 곡 우선)에서 Spotify 아티스트 ID를 알아내요
        const picks = await payload.find({
          collection: 'picks',
          where: { artist: { equals: a.id } },
          limit: 10,
          depth: 0,
          overrideAccess: true,
          select: { spotifyUrl: true, artistName: true },
        })
        const pk = picks.docs.find((p) => norm((p.artistName || '').split(',')[0]) === norm(a.name || '')) || picks.docs[0]
        const tid = parseSpotify(pk?.spotifyUrl || '')?.id
        if (tid) {
          const t = await getJSON<{ artists?: { id?: string; name?: string }[] }>(
            `https://api.spotify.com/v1/tracks/${tid}`,
            tok.access_token,
            deadline,
          )
          const arts = t.body?.artists || []
          aid = (arts.find((x) => norm(x.name || '') === norm(a.name || '')) || arts[0])?.id || null
        }
      }
      let best: SpAlbumLite | null = null
      if (aid) {
        let url: string | null =
          `https://api.spotify.com/v1/artists/${aid}/albums?include_groups=album,single&limit=10`
        for (let page = 0; url && page < 30; page++) {
          const r: { status: number; body?: { items?: SpAlbumLite[]; next?: string | null } } = await getJSON(
            url,
            tok.access_token,
            deadline,
          )
          if (!r.body) break
          for (const al of r.body.items || []) {
            // 다른 아티스트 곡에 피처링으로만 참여한 싱글은 빼요 (첫 번째 아티스트가 이 아티스트여야 함)
            if (al.artists?.[0]?.id && al.artists[0].id !== aid) continue
            if (!best || fullDate(al.release_date) < fullDate(best.release_date)) best = al
          }
          url = r.body.next || null
          // Spotify가 쉬라고 하지 않게 천천히 물어봐요
          await sleep(400)
        }
      }
      await payload.update({
        collection: 'artists',
        id: a.id,
        overrideAccess: true,
        data: {
          spotifyArtistId: aid,
          debutTitle: best?.name || null,
          debutDate: best?.release_date || null,
          debutCover: coverKey(best?.images?.[0]?.url) || null,
          debutCheckedAt: new Date().toISOString(),
        },
      })
      await sleep(400)
      done++
      if (best) found++
      else missed.push(a.name || String(a.id))
    }
  } catch (e) {
    const p = await rememberPause(payload, e)
    if (p) return { done, found, message: p }
    return { done, found, message: e instanceof Error ? e.message : String(e) }
  }
  const left = todo.totalDocs - done
  return {
    done,
    found,
    left,
    missed: missed.slice(0, 20),
    message: left
      ? `아티스트 ${done}팀 데뷔작을 확인했어요 (찾음 ${found}). 남은 ${left}팀은 한 번 더 부르면 이어서 해요.`
      : `데뷔작 확인을 마쳤어요. (이번에 ${done}팀, 찾음 ${found})`,
  }
}
