import Link from 'next/link'
import { LANG_HTML, type ArticleLang } from '@/lib/data'
import { genreReadHref, getGenreRead, leadCover, readingMinutes } from '@/lib/genreReads'

const MIN: Record<ArticleLang, (n: number) => string> = {
  ko: (n) => `${n}분`,
  en: (n) => `${n} min read`,
  ja: (n) => `${n}分`,
  'zh-tw': (n) => `${n}分鐘`,
}

/** Articles 목록에 끼우는 장르 읽기 카드. 날짜 대신 읽는 시간을 보여 줘요 */
export function GenreReadCard({ slug, lang }: { slug: string; lang: ArticleLang }) {
  const read = getGenreRead(slug)
  if (!read) return null
  const t = read.text[lang]
  return (
    <Link href={`${genreReadHref(slug, lang)}${lang === 'ko' ? '#read' : ''}`} className="card" lang={LANG_HTML[lang]}>
      <div className="gread-card__img">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={leadCover(read)} alt="" width={640} height={640} loading="lazy" />
      </div>
      <div className="card__meta">
        <span className="label label--ink">Genre</span>
        <span className="label">{MIN[lang](readingMinutes(t, lang))}</span>
      </div>
      <h3 className="card__title">{t.title}</h3>
    </Link>
  )
}
