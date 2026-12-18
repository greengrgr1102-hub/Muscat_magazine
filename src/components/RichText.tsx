import { RichText as LexicalRichText } from '@payloadcms/richtext-lexical/react'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import type { JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import type { Media } from '@/payload-types'
import { mediaAlt, mediaCaption } from '@/lib/mediaText'

type Lang = 'ko' | 'ja' | 'en' | 'zh-tw' | null | undefined

// 본문에 넣은 사진: 사진 + 밑에 작은 설명
const makeConverters = (lang?: Lang): JSXConvertersFunction => ({ defaultConverters }) => ({
  ...defaultConverters,
  upload: ({ node }) => {
    const m = (node as unknown as { value?: Media | number }).value
    if (!m || typeof m !== 'object' || !m.url) return null
    const src = m.sizes?.large?.url || m.url
    const caption = mediaCaption(m, lang)
    return (
      <figure className="prose-figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={mediaAlt(m, lang)} width={m.width || undefined} height={m.height || undefined} loading="lazy" />
        {caption ? <figcaption className="caption">{caption}</figcaption> : null}
      </figure>
    )
  },
})

const converters = { ko: makeConverters('ko'), ja: makeConverters('ja'), en: makeConverters('en'), 'zh-tw': makeConverters('zh-tw') }

export function RichText({ data, className = 'prose', lang }: { data?: unknown; className?: string; lang?: Lang }) {
  const state = data as SerializedEditorState | null | undefined
  if (!state?.root?.children?.length) return null
  // 빈 문단 하나만 있는 경우도 건너뜁니다.
  const hasText = JSON.stringify(state.root).includes('"text":"') || JSON.stringify(state.root).includes('"type":"upload"')
  if (!hasText) return null
  return <LexicalRichText data={state} className={className} converters={converters[lang || 'ko']} />
}
