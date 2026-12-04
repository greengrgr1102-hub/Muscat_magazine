import { sql } from '@payloadcms/db-postgres'
import 'server-only'
import { getClient } from './data'

// 아티스트 워들(앨범 모드)에 쓰는 앨범 목록.
// 커버(앨범) 하나당 한 줄: 발매 연도·나라·형태·장르가 모두 있는 앨범만 문제·답으로 써요.
export type WordleAlbum = {
  /** 앨범 키 (커버 주소 끝 24자) — 앨범 페이지 주소와 같아요 */
  k: string
  /** 앨범 이름 */
  t: string
  /** 아티스트 */
  a: string
  /** 커버 (작은 것) */
  cv: string
  /** 발매 연도 */
  y: number
  /** 나라 두 글자 */
  c: string
  /** 형태: album · ep · single */
  f: string
  /** 장르 이름 */
  g: string[]
  /** 구성: solo · band · idol (모르면 없음) */
  s?: string
  /** 성별: male · female · mixed (모르면 없음) */
  x?: string
  /** 다른 이름 (아티스트 정보의 「다른 이름」) — 한글로도 검색되게 */
  al?: string
}

type Row = Record<string, unknown>
let memo: { at: number; list: WordleAlbum[] } | null = null
const TTL = 30 * 60 * 1000

export async function wordleAlbums(): Promise<WordleAlbum[]> {
  if (memo && memo.list.length && Date.now() - memo.at < TTL) return memo.list
  const payload = await getClient()
  const db = payload.db as unknown as {
    drizzle: { execute: (x: unknown) => Promise<{ rows: Row[] }> }
  }
  // 나라는 앨범이 아니라 아티스트 기준 (같은 아티스트면 앨범마다 같은 나라)
  const base = await db.drizzle.execute(sql`
    with ac as (
      select lower(split_part(artist_name, ', ', 1)) as a, mode() within group (order by country) as c
      from picks where country is not null group by 1
    )
    select right(p.cover_url, 24) as k,
           max(p.album) as t,
           mode() within group (order by p.artist_name) as a,
           max(p.cover_url) as cv,
           min(left(p.release_date, 4)) as y,
           mode() within group (order by ac.c) as c,
           mode() within group (order by p.release_type) as f,
           max(i.kind::text) as s,
           max(i.gender::text) as x,
           max(i.aliases) as al
    from picks p
    left join ac on ac.a = lower(split_part(p.artist_name, ', ', 1))
    left join artist_info i on lower(i.name) = lower(split_part(p.artist_name, ', ', 1))
    where p.cover_url like 'https://%/image/%' and p.release_date ~ '^[0-9]{4}' and p.album is not null
    group by right(p.cover_url, 24)`)
  const gen = await db.drizzle.execute(sql`
    select right(p.cover_url, 24) as k, array_agg(distinct g.name) as gs
    from picks p
    join picks_rels r on r.parent_id = p.id and r.path = 'genres'
    join genres g on g.id = r.genres_id
    where p.cover_url like 'https://%/image/%'
    group by right(p.cover_url, 24)`)
  const gmap = new Map(gen.rows.map((r) => [String(r.k), (r.gs as string[]) || []]))
  // 아이돌: K-Pop 장르가 붙은 아티스트 중 솔로가 아닌 팀 (K-Pop은 아이돌에만 붙여요)
  const idol = await db.drizzle.execute(sql`
    select distinct lower(split_part(p.artist_name, ', ', 1)) as a
    from picks p
    join picks_rels r on r.parent_id = p.id and r.path = 'genres'
    join genres g on g.id = r.genres_id
    where g.name = 'K-Pop'`)
  const idols = new Set(idol.rows.map((r) => String(r.a)))
  const list: WordleAlbum[] = []
  for (const r of base.rows) {
    const k = String(r.k)
    const g = gmap.get(k) || []
    const y = Number(r.y)
    if (!r.c || !r.f || !g.length || !y) continue
    const item: WordleAlbum = {
      k,
      t: String(r.t),
      a: String(r.a || ''),
      cv: String(r.cv).replace('ab67616d0000b273', 'ab67616d00001e02'),
      y,
      c: String(r.c),
      f: String(r.f),
      g: g.slice(0, 8),
      // 아이돌 그룹만 「아이돌」, 아이돌 출신·멤버 솔로는 「솔로」
      ...(idols.has(
        String(r.a || '')
          .split(', ')[0]
          .toLowerCase(),
      ) && r.s !== 'solo'
        ? { s: 'idol' }
        : r.s
          ? { s: String(r.s) }
          : {}),
      ...(r.x ? { x: String(r.x) } : {}),
      ...(r.al ? { al: String(r.al) } : {}),
    }
    // 구성·성별을 모르는 아티스트는 게임에 내보내지 않아요
    if (!item.s || !item.x) continue
    list.push(item)
  }
  list.sort((x, z) => (x.k < z.k ? -1 : 1))
  // 같은 앨범이 Spotify에 두 번 올라가 커버 주소가 다른 경우(정규·EP판 등): 이름+대표 아티스트가 같으면 하나만
  const norm = (v: string) =>
    v
      .toLowerCase()
      .normalize('NFKC')
      .replace(/[^\p{L}\p{N}]/gu, '')
  const seen = new Set<string>()
  const uniq = list.filter((a) => {
    const key = `${norm(a.t)}|${norm(a.a.split(', ')[0] || a.a)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  memo = { at: Date.now(), list: uniq }
  return uniq
}
