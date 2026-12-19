import type { Media } from '@/payload-types'

type Lang = 'ko' | 'ja' | 'en' | 'zh-tw' | null | undefined

const HANGUL = /[\u3131-\u318E\uAC00-\uD7A3]/

// 한국어로만 적힌 설명을 다른 언어 글에서 쓸 때: 자주 쓰는 말(… 제공, 라이브)만 바꾸고,
// 그래도 한글이 남으면 보여 주지 않아요(외국 독자에게 한국어 설명이 그대로 나오지 않게).
function localize(text: string, lang: Lang): string {
  if (!text || !lang || lang === 'ko' || !HANGUL.test(text)) return text
  const t = text
    .replace(/\(([^()]*?)\s*제공\)/g, (_, who: string) =>
      lang === 'en' ? `(courtesy of ${who})` : `（${who} 提供）`,
    )
    .replace(/라이브/g, lang === 'en' ? 'live' : lang === 'ja' ? 'ライブ' : '現場')
  return HANGUL.test(t) ? '' : t
}

// 기사 언어에 맞는 대체 텍스트·사진 설명. 일본어는 일본어 칸이 있으면 그걸 쓰고,
// 그 밖에는 한국어 글을 바탕으로 해요.
export function mediaAlt(m: Partial<Media> | null | undefined, lang?: Lang): string {
  if (!m) return ''
  if (lang === 'ja' && m.altJa) return m.altJa
  const base = m.alt || ''
  return lang && lang !== 'ko' && HANGUL.test(base) ? localize(base, lang) || base : base
}

export function mediaCaption(m: Partial<Media> | null | undefined, lang?: Lang): string {
  if (!m) return ''
  if (lang === 'ja' && m.captionJa) return m.captionJa
  return localize(m.caption || '', lang)
}
