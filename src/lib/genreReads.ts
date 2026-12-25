import data from '@/data/genreReads.json'
import type { ArticleLang } from '@/lib/data'

// 장르 페이지의 긴 글 (장르 읽기). 글을 더하려면 src/data/genreReads.json에 장르 주소(slug)로 넣어요.
// 본문 규칙: "*" = 쉬어 가는 선, ">"로 시작 = 크게 보이는 한 줄, [[글자|앨범 키]] = 앨범 링크(커버도 같이 보여요)
export type GenreText = { title: string; short: string; body: string[]; listen: string[] }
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
