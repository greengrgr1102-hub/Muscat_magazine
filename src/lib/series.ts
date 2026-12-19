import type { Article } from '@/payload-types'

// 고정 연재. 이름·소개는 여기서 바꾸면 사이트 전체(연재 페이지·글 머리·목록)에 바로 반영돼요.
// 주소(/series/weekly)는 이름이 바뀌어도 그대로라 검색·공유 링크가 깨지지 않아요.
// 이름은 사용자가 정함(2026-12-19): Muscat Review
export type Series = {
  slug: string
  name: string
  tagline: string
  description: string
  /** 이 연재에 들어가는 글 종류 */
  type: Article['type']
}

export const SERIES: Series[] = [
  {
    slug: 'weekly',
    name: 'Muscat Review',
    tagline: '매주 한 장, 귀로 고른 앨범 리뷰',
    description: '머스캣 매거진이 매주 한 장씩 골라 깊이 듣고 쓰는 앨범 리뷰 연재입니다.',
    type: 'review',
  },
]

export const seriesFor = (type?: Article['type'] | null) => SERIES.find((s) => s.type === type) || null
export const seriesBySlug = (slug: string) => SERIES.find((s) => s.slug === slug) || null
