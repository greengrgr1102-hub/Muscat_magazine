import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'
import { GenreReadFold } from '@/components/GenreReadFold'
import { HREFLANG, LANG_CODE, LANG_HTML, type ArticleLang } from '@/lib/data'
import { READ_LANGS, coverOf, genreReadHref, linkKeys, readingMinutes, type GenreRead as Read } from '@/lib/genreReads'

const UI: Record<ArticleLang, { more: string; min: (n: number) => string; order: string; sources: string }> = {
  ko: { more: '이어서 읽기', min: (n) => `${n}분`, order: '이 순서로 들어 보세요', sources: '참고한 자료' },
  en: { more: 'Keep reading', min: (n) => `${n} min`, order: 'Listen in this order', sources: 'Sources' },
  ja: { more: '続きを読む', min: (n) => `${n}分`, order: 'この順番で聴いてみてください', sources: '参考資料' },
  'zh-tw': { more: '繼續閱讀', min: (n) => `${n}分鐘`, order: '建議依這個順序聽', sources: '參考資料' },
}

/** [[글자|앨범 키]]를 앨범 링크로 */
function inline(p: string): ReactNode[] {
  return p.split(/(\[\[.+?\|[a-z0-9]{24}\]\])/g).map((x, i) => {
    const m = x.match(/^\[\[(.+?)\|([a-z0-9]{24})\]\]$/)
    return m ? (
      <Link key={i} href={`/picks/albums/${m[2]}`}>
        {m[1]}
      </Link>
    ) : (
      <Fragment key={i}>{x}</Fragment>
    )
  })
}

function Cover({ albumKey }: { albumKey: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={coverOf(albumKey)} alt="" width={640} height={640} loading="lazy" />
}

function Body({ read, parts }: { read: Read; parts: string[] }) {
  return parts.map((p, i) => {
    if (p === '*') return <hr key={i} />
    if (p.startsWith('>')) return <p key={i} className="gread__tip">{p.slice(1)}</p>
    const keys = linkKeys(p)
    return (
      <Fragment key={i}>
        <p>{inline(p)}</p>
        {keys.length ? (
          <div className="gread__covers">
            {keys.map((k) => (
              <Link key={k} href={`/picks/albums/${k}`}>
                <Cover albumKey={k} />
                <span>{read.albums[k].title}</span>
                <small>{read.albums[k].artist}</small>
              </Link>
            ))}
          </div>
        ) : null}
      </Fragment>
    )
  })
}

/** 장르 읽기 글. fold면 첫 장면만 보여요 (장르 페이지에서) */
export function GenreRead({ read, slug, lang, fold = false }: { read: Read; slug: string; lang: ArticleLang; fold?: boolean }) {
  const t = read.text[lang]
  const ui = UI[lang]
  const cut = t.body.indexOf('*')
  const rest = (
    <>
      <Body read={read} parts={t.body.slice(cut)} />
      <h3 className="gread__sub">{ui.order}</h3>
      <ol className="gread__list">
        {read.listen.map((k, i) => (
          <li key={k}>
            <Link href={`/picks/albums/${k}`}>
              <Cover albumKey={k} />
              <span>
                <b>{read.albums[k].title}</b>
                <small>
                  {read.albums[k].artist} · {read.albums[k].year}
                </small>
                <em>{t.listen[i]}</em>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <details className="gread__src">
        <summary>{ui.sources}</summary>
        <ul>
          {read.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer">
                {lang === 'ko' ? s.name : decodeURIComponent(s.url.replace(/^https?:\/\/(www\.)?/, ''))}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </>
  )
  return (
    <article id="read" className="wrap gread" lang={LANG_HTML[lang]}>
      <div className="gread__col">
        <nav className="lang-switch gread__lang" aria-label="언어 / Language">
          {READ_LANGS.map((l) =>
            l === lang ? (
              <span key={l} className="lang-switch__item is-current" aria-current="page">
                {LANG_CODE[l]}
              </span>
            ) : (
              <Link key={l} href={genreReadHref(slug, l)} className="lang-switch__item" hrefLang={HREFLANG[l]} lang={LANG_HTML[l]} title={read.text[l].title}>
                {LANG_CODE[l]}
              </Link>
            ),
          )}
        </nav>
        <h2 className="h-lg">{t.title}</h2>
        <Body read={read} parts={t.body.slice(0, cut)} />
        {fold ? (
          <GenreReadFold label={ui.more} minutes={ui.min(readingMinutes(t, lang))}>
            {rest}
          </GenreReadFold>
        ) : (
          rest
        )}
      </div>
    </article>
  )
}
