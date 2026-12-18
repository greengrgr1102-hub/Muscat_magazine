import type { Media } from '@/payload-types'

type Lang = 'ko' | 'ja' | 'en' | 'zh-tw' | null | undefined

// 기사 언어에 맞는 대체 텍스트·사진 설명. 일본어 글이 비어 있으면 한국어 글을 그대로 씁니다.
export function mediaAlt(m: Partial<Media> | null | undefined, lang?: Lang): string {
  if (!m) return ''
  return (lang === 'ja' && m.altJa) || m.alt || ''
}

export function mediaCaption(m: Partial<Media> | null | undefined, lang?: Lang): string {
  if (!m) return ''
  return (lang === 'ja' && m.captionJa) || m.caption || ''
}
