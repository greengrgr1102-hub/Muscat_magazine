import { HREFLANG } from '@/lib/data'
import { READ_LANGS, genreReadHref } from '@/lib/genreReads'

/** 같은 글의 다른 언어 판 주소 (검색엔진용). base를 주면 전체 주소로 */
export function genreReadAlternates(slug: string, base = ''): Record<string, string> {
  return {
    ...Object.fromEntries(READ_LANGS.map((l) => [HREFLANG[l], `${base}${genreReadHref(slug, l)}`])),
    'x-default': `${base}${genreReadHref(slug, 'ko')}`,
  }
}
