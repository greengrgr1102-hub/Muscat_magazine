import type { Metadata } from 'next'
import Link from 'next/link'
import { ListenTabs } from '@/components/ListenTabs'
import { PickFilters } from '@/components/PickFilters'
import { GenrePicker } from '@/components/GenrePicker'
import { AlbumCard } from '@/components/AlbumCard'
import { MyLikedAlbums } from '@/components/MyLikedAlbums'
import { cleanFilter, findPickAlbums, getGenresByUse } from '@/lib/data'

export const metadata: Metadata = {
  title: "Albums — Editor's Picks",
  alternates: { canonical: '/picks/albums' },
  description: '머스캣 에디터가 들은 곡을 앨범 단위로 묶어 봤어요.',
}

export default async function PickAlbumsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const sp = await searchParams
  // 좋아요 많은 순이 기본. 「mine」은 내가 하트 누른 앨범(브라우저에 저장돼 있어서 화면에서 불러와요).
  const sort =
    sp.sort === 'new' ? 'new' : sp.sort === 'old' ? 'old' : sp.sort === 'mine' ? 'mine' : 'likes'
  const f = cleanFilter(sp)
  const q = (sp.q || '').slice(0, 60)
  const page = Math.max(1, Number(sp.page) || 1)
  const [{ albums, totalDocs, totalPages }, genres] = await Promise.all([
    // 내가 좋아요한 게 하나도 없을 때 대신 보여줄 랜덤 앨범도 같이 준비해 둬요
    findPickAlbums(
      sort === 'mine' ? { sort: 'random', limit: 24 } : { page, sort, q, f },
    ),
    getGenresByUse(),
  ])
  const gKeep: Record<string, string> = f.g?.length
    ? { g: f.g.join(','), ...(f.gm ? { gm: f.gm } : {}) }
    : {}
  const href = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams()
    const v = { sort, q, page, ...o }
    if (v.sort === 'new' || v.sort === 'old' || v.sort === 'mine') p.set('sort', String(v.sort))
    if (v.q) p.set('q', String(v.q))
    if (f.era?.length) p.set('era', f.era.join(','))
    if (f.c?.length) p.set('c', f.c.join(','))
    if (f.type?.length) p.set('type', f.type.join(','))
    if (f.g?.length) p.set('g', f.g.join(','))
    if (f.gm) p.set('gm', f.gm)
    if (Number(v.page) > 1) p.set('page', String(v.page))
    const s = p.toString()
    return `/picks/albums${s ? `?${s}` : ''}`
  }

  return (
    <>
      <section className="page-title wrap">
        <h1 className="page-title__h">
          <span className="display-lg">Albums</span>
          <sup className="label">{totalDocs.toLocaleString()}</sup>
        </h1>
        <p className="muted page-title__desc">
          에디터가 들은 곡을 앨범으로 묶었어요.
          <br />하트를 많이 받은 앨범이 앞에 와요. 아직 하트가 없으면 하루 단위로 섞어서 보여드려요.
        </p>
      </section>
      <ListenTabs />

      <section className="wrap section">
        <div className="plist-head">
          <h2 className="h-lg">
            {sort === 'mine' ? '내가 좋아요한 앨범' : q ? `‘${q}’ 검색 결과` : '앨범으로 보기'}
          </h2>
          {sort === 'mine' ? null : <form action="/picks/albums" className="plist-search" role="search">
            {sort !== 'likes' ? <input type="hidden" name="sort" value={sort} /> : null}
            {f.era?.length ? <input type="hidden" name="era" value={f.era.join(',')} /> : null}
            {f.c?.length ? <input type="hidden" name="c" value={f.c.join(',')} /> : null}
            {f.type?.length ? <input type="hidden" name="type" value={f.type.join(',')} /> : null}
            {f.g?.length ? <input type="hidden" name="g" value={f.g.join(',')} /> : null}
            {f.gm ? <input type="hidden" name="gm" value={f.gm} /> : null}
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="앨범·아티스트·곡 검색"
              aria-label="앨범 검색"
            />
            <button type="submit" className="btn btn--outline">
              <span>찾기</span>
            </button>
          </form>}
        </div>
        {sort === 'mine' ? null : <><PickFilters
          base="/picks/albums"
          keep={{ ...(sort !== 'likes' ? { sort } : {}), ...(q ? { q } : {}), ...gKeep }}
          f={f}
        />
        <GenrePicker
          genres={genres.map((g) => ({ name: g.name, slug: g.slug, n: g.n, aliases: g.aliases }))}
          selected={f.g || []}
          mode={f.gm === 'any' ? 'any' : 'all'}
          base="/picks/albums"
          keep={{
            ...(sort !== 'likes' ? { sort } : {}),
            ...(q ? { q } : {}),
            ...(f.era?.length ? { era: f.era.join(',') } : {}),
            ...(f.c?.length ? { c: f.c.join(',') } : {}),
            ...(f.type?.length ? { type: f.type.join(',') } : {}),
          }}
        /></>}
        <p className="small plist-order">
          {sort === 'likes' ? (
            <span aria-current="true">좋아요 많은 순</span>
          ) : (
            <Link href={href({ sort: 'likes', page: 1 })}>좋아요 많은 순</Link>
          )}
          {sort === 'mine' ? (
            <span aria-current="true">내가 좋아요한</span>
          ) : (
            <Link href={href({ sort: 'mine', page: 1 })}>내가 좋아요한</Link>
          )}
          {sort === 'new' ? (
            <span aria-current="true">최신 발매순</span>
          ) : (
            <Link href={href({ sort: 'new', page: 1 })}>최신 발매순</Link>
          )}
          {sort === 'old' ? (
            <span aria-current="true">오래된 순</span>
          ) : (
            <Link href={href({ sort: 'old', page: 1 })}>오래된 순</Link>
          )}
        </p>

        {sort === 'mine' ? (
          <MyLikedAlbums fallback={albums} />
        ) : albums.length ? (
          <ul className="palb-grid">
            {albums.map((a) => (
              <AlbumCard key={a.key} a={a} />
            ))}
          </ul>
        ) : (
          <p className="muted">조건에 맞는 앨범이 없어요.</p>
        )}

        {sort !== 'mine' && totalPages > 1 ? (
          <nav className="plist-pages" aria-label="페이지">
            {page > 1 ? (
              <Link className="btn btn--outline" href={href({ page: page - 1 })}>
                <span>← 앞</span>
              </Link>
            ) : (
              <span />
            )}
            <p className="label">
              {page} / {totalPages}
            </p>
            {page < totalPages ? (
              <Link className="btn btn--outline" href={href({ page: page + 1 })}>
                <span>다음 →</span>
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </section>
    </>
  )
}
