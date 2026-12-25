import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { GenreRead } from '@/components/GenreRead'
import { ArrowLink } from '@/components/ui'
import { LANG_HTML, getGenre, type ArticleLang } from '@/lib/data'
import { READ_LANGS, genreReadHref, getGenreRead, readDescription, readTitle } from '@/lib/genreReads'
import { genreReadAlternates } from '@/lib/genreReadMeta'

type Params = Promise<{ slug: string; lang: string }>

const OG_LOCALE: Record<ArticleLang, string> = { ko: 'ko_KR', ja: 'ja_JP', en: 'en_US', 'zh-tw': 'zh_TW' }
const BACK: Record<ArticleLang, (n: string) => string> = {
  ko: (n) => `${n} 앨범 보기`,
  en: (n) => `${n} albums`,
  ja: (n) => `${n}のアルバム`,
  'zh-tw': (n) => `${n} 專輯`,
}

async function load(params: Params) {
  const p = await params
  const slug = decodeURIComponent(p.slug)
  const read = getGenreRead(slug)
  // 한국어 글은 장르 페이지(/genres/shoegaze)에 있어요
  if (!read || p.lang === 'ko' || !READ_LANGS.includes(p.lang as ArticleLang)) return null
  const genre = await getGenre(slug)
  return genre ? { slug, read, genre, lang: p.lang as ArticleLang } : null
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = await load(params)
  if (!d) return {}
  const t = d.read.text[d.lang]
  const title = readTitle(t, d.genre.name, d.lang)
  const description = readDescription(t)
  return {
    title,
    description,
    alternates: { canonical: genreReadHref(d.slug, d.lang), languages: genreReadAlternates(d.slug) },
    openGraph: { siteName: 'Muscat Magazine', title, description, locale: OG_LOCALE[d.lang], images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Muscat Magazine' }] },
  }
}

export default async function GenreReadPage({ params }: { params: Params }) {
  const d = await load(params)
  if (!d) notFound()
  return (
    <>
      <section className="wrap artist-head" lang={LANG_HTML[d.lang]}>
        <ArrowLink href={`/genres/${d.slug}`} back>
          {BACK[d.lang](d.genre.name)}
        </ArrowLink>
        <div>
          <p className="label">Genre</p>
          <h1 className="display-lg">{d.genre.name}</h1>
        </div>
        <p className="muted genre-desc">{d.read.text[d.lang].short}</p>
      </section>
      <GenreRead read={d.read} slug={d.slug} lang={d.lang} />
    </>
  )
}

export const revalidate = 3600
