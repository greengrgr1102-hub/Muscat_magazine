import data from '@/data/genreReads.json'
import type { ArticleLang } from '@/lib/data'
import { searchKey } from '@/lib/searchKey'

// 장르 페이지의 긴 글 (장르 읽기). 글을 더하려면 src/data/genreReads.json에 장르 주소(slug)로 넣어요.
// 본문 규칙: "*" = 쉬어 가는 선, ">"로 시작 = 크게 보이는 한 줄, [[글자|앨범 키]] = 앨범 링크(커버도 같이 보여요)
// name = 그 언어로 부르는 장르 이름 (영어는 장르 페이지 이름 그대로라 비워 둬요)
export type GenreText = { name?: string; title: string; short: string; body: string[]; listen: string[] }
export type GenreRead = {
  /** 추천 순서대로 앨범 키 */
  listen: string[]
  /** 목록 카드 커버를 따로 고를 때만 (다른 글과 커버가 겹칠 때) */
  cover?: string
  albums: Record<string, { title: string; artist: string; year: string }>
  sources: { name: string; url: string }[]
  text: Record<ArticleLang, GenreText>
}

export const READ_LANGS: ArticleLang[] = ['ko', 'en', 'ja', 'zh-tw']
const READS = data as unknown as Record<string, GenreRead>

export const genreReadSlugs = () => Object.keys(READS)
export const getGenreRead = (slug: string): GenreRead | null => (Object.hasOwn(READS, slug) ? READS[slug] : null)

/** 목록 카드에 쓰는 대표 커버: 따로 고른 게 없으면 추천 첫 앨범 */
export const leadCover = (r: GenreRead) => coverOf(r.cover ?? r.listen[0])

/** 한국어는 장르 페이지 그대로, 다른 언어는 /genres/shoegaze/en 처럼 */
export const genreReadHref = (slug: string, lang: ArticleLang) =>
  lang === 'ko' ? `/genres/${slug}` : `/genres/${slug}/${lang}`

export const coverOf = (key: string) => `https://i.scdn.co/image/ab67616d0000b273${key}`

const LINK = /\[\[(.+?)\|([a-z0-9]{24})\]\]/g
export const linkKeys = (p: string) => [...p.matchAll(LINK)].map((m) => m[2])
export const plain = (p: string) => p.replace(LINK, '$1')

export function readingMinutes(t: GenreText, lang: ArticleLang) {
  const s = t.body.map(plain).join(' ')
  return Math.max(1, Math.round(lang === 'en' ? s.split(/\s+/).length / 220 : s.length / 450))
}

/** 검색 결과에 보이는 설명: 첫 문단에서 160자 안쪽 */
export function readDescription(t: GenreText) {
  const s = plain(t.body[0])
  return s.length <= 160 ? s : `${s.slice(0, 157).trimEnd()}…`
}

/** 검색엔진·탭에 보이는 제목: 시티팝(City Pop): 86위였던 노래 */
export function readTitle(t: GenreText, genreName: string, lang: ArticleLang) {
  if (!t.name) return `${genreName}: ${t.title}`
  return lang === 'ko' ? `${t.name}(${genreName}): ${t.title}` : `${t.name}（${genreName}）: ${t.title}`
}

/**
 * 사이트 검색: 장르 이름, 글 제목, 본문에서 찾아요.
 * 맞은 언어의 글로 이어지고, 여러 언어에서 맞으면 한국어가 먼저예요.
 * genreSlugs = 장르 검색에서 이미 찾은 장르 (다른 표기로 찾았을 때도 글이 나오게)
 */
export function searchGenreReads(q: string, genreSlugs: string[] = []): { slug: string; lang: ArticleLang }[] {
  const term = q.trim()
  const key = searchKey(term)
  if (key.length < 2) return []
  // 영어는 단어 시작에서만 (love가 glove에 걸리지 않게)
  const word = /^[\x20-\x7e]+$/.test(term)
    ? new RegExp(`(^|[^\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu')
    : null
  const has = (s: string) => (word ? word.test(s) : searchKey(s).includes(key))
  const found: { slug: string; lang: ArticleLang; score: number }[] = []
  for (const slug of genreReadSlugs()) {
    const read = READS[slug]
    let best: { lang: ArticleLang; score: number } | null = genreSlugs.includes(slug) ? { lang: 'ko', score: 2 } : null
    for (const lang of READ_LANGS) {
      const t = read.text[lang]
      const nameHit = searchKey(t.name) === key || (lang === 'ko' && searchKey(slug) === key)
      const score = nameHit ? 4 : has(t.title) ? 3 : t.body.some((p) => has(plain(p))) ? 1 : 0
      if (score > (best?.score || 0)) best = { lang, score }
    }
    if (best) found.push({ slug, ...best })
  }
  return found.sort((a, b) => b.score - a.score).map(({ slug, lang }) => ({ slug, lang }))
}
