import type { Media } from '@/payload-types'

type Lang = 'ko' | 'ja' | 'en' | 'zh-tw' | null | undefined

const HANGUL = /[\u3131-\u318E\uAC00-\uD7A3]/

// 한국어로만 적힌 설명을 다른 언어 글에서 쓸 때: 자주 쓰는 말(… 제공, 라이브)만 바꾸고,
// 그래도 한글이 남으면 보여 주지 않아요(외국 독자에게 한국어 설명이 그대로 나오지 않게).
// 한글 이름 아티스트의 영어 이름 — 외국어 글의 「사진 제공」 표기에 써요.
// (새 한국 아티스트 인터뷰를 올리면 여기에 이름을 더해 주세요. 없으면 외국어 글에서 표기가 숨겨져요.)
const EN_NAME: Record<string, string> = {
  양율: 'yangyul',
  푸니푸니덴키: 'punipunidenki',
  '올드 잉글리쉬 쉽독': 'Old English Sheepdog',
  산보: 'Sanbo',
  한그린: 'Hangrin',
  선명: 'sunmyeong',
  해파: 'Haepa',
  변정아: 'Byun Jeonga',
  산만한시선: 'Sanmanhan Siseon',
  최제니: 'Jenny Choi',
  '생활의 설계': 'Seikatsu no Sekkei',
  서문근희: 'Seomun Geunhee',
  녹음: 'Nokeum',
  // evenif 멤버 (인터뷰 답한 사람 이름)
  박준영: 'Park Junyoung',
  민지선: 'Min Jiseon',
  박성호: 'Park Sungho',
}

// 일본어 글에서는 한국 사람 이름을 가타카나로 (없으면 영어 이름)
const JA_NAME: Record<string, string> = {
  박준영: 'パク・ジュニョン',
  민지선: 'ミン・ジソン',
  박성호: 'パク・ソンホ',
}

/** 외국어 글에서 한글 이름 대신 쓸 이름: 아티스트의 다른 표기(nameAlt)가 한글이 아니면 그것, 아니면 위 영어 이름 */
export function nameFor(name: string, lang?: Lang, alt?: string | null): string {
  if (!name || !lang || lang === 'ko' || !HANGUL.test(name)) return name
  const en = EN_NAME[name.trim()]
  if (lang === 'ja' && JA_NAME[name.trim()]) return JA_NAME[name.trim()]
  if (en && lang !== 'ja') return en
  if (alt && !HANGUL.test(alt)) return alt
  return en || name
}

// 「사진 제공: 이름」·「사진: 이름」 → 기사 언어로
function credit(text: string, lang: Lang): string | null {
  const m = text.trim().match(/^사진( 제공)?:\s*(.+)$/)
  if (!m) return null
  const who = EN_NAME[m[2].trim()] || m[2].trim()
  const given = Boolean(m[1])
  if (lang === 'en') return given ? `Photo courtesy of ${who}` : `Photo: ${who}`
  if (lang === 'ja') return given ? `写真提供：${who}` : `写真：${who}`
  return given ? `照片提供：${who}` : `攝影：${who}`
}

function localize(text: string, lang: Lang): string {
  if (!text || !lang || lang === 'ko' || !HANGUL.test(text)) return text
  const c = credit(text, lang)
  if (c !== null) return HANGUL.test(c) ? '' : c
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
