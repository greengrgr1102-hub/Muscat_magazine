'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'

type Item = {
  id: number
  title: string
  kindLabel: string
  coverUrl: string | null
  href: string
  artistName: string
  tracks: { title: string }[]
}
type File = { n: number; title: string; wav: string | null; mp3: string | null }

// My Room 「내 컬렉션」 — 받은 발매를 곡마다 WAV · MP3로 다시 받아요 (피그마 M12)
export function MyCollection() {
  const [docs, setDocs] = useState<Item[] | null>(null)
  const [open, setOpen] = useState<Record<number, File[]>>({})
  useEffect(() => {
    fetch('/studio/api/collection', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setDocs(j?.docs || []))
      .catch(() => setDocs([]))
  }, [])
  async function files(id: number) {
    if (open[id]) return setOpen(({ [id]: _, ...rest }) => rest)
    const r = await fetch('/studio/api/get', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ release: id }),
    }).catch(() => null)
    const j = await r?.json().catch(() => null)
    if (j?.ok) setOpen((c) => ({ ...c, [id]: j.files }))
  }
  if (!docs?.length) return null
  return (
    <section className="wrap my-sec" id="collection">
      <p className="label">내 컬렉션 · {docs.length}</p>
      <ul className="my-coll">
        {docs.map((d) => (
          <li key={d.id}>
            <Link href={d.href} className="my-coll__cover">
              {d.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.coverUrl} alt="" loading="lazy" />
              ) : null}
            </Link>
            <span className="my-coll__text">
              <Link href={d.href}>
                <strong>{d.title}</strong>
              </Link>
              <span className="muted small">
                {d.artistName} · {d.kindLabel} · {d.tracks.length}곡
              </span>
            </span>
            <button type="button" className="my-coll__get" onClick={() => files(d.id)}>
              {open[d.id] ? '접기' : '받기'}
            </button>
            {open[d.id] ? (
              <ol className="rel-files my-coll__files">
                {open[d.id].map((f) => (
                  <li key={f.n}>
                    <span>
                      {f.n}. {f.title}
                    </span>
                    {f.wav ? (
                      <a href={f.wav} download>
                        WAV
                      </a>
                    ) : null}
                    {f.mp3 ? (
                      <a href={f.mp3} download>
                        MP3
                      </a>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

type Feed = { kind: 'post' | 'release'; at: string; artist: string; text: string; href: string; cover: string | null }
type Following = {
  artists: { id: number; name: string; slug: string }[]
  feed: Feed[]
  hideName: boolean
}
const day = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }).format(new Date(iso))

// My Room 「팔로우 중」 — 팔로우한 아티스트 + 그 아티스트들의 새 소식 · 새 발매 (피그마 M14)
export function MyFollowing() {
  const [d, setD] = useState<Following | null>(null)
  useEffect(() => {
    fetch('/studio/api/following', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j?.ok ? setD(j) : setD({ artists: [], feed: [], hideName: false })))
      .catch(() => null)
  }, [])
  async function setHide(hideName: boolean) {
    setD((c) => (c ? { ...c, hideName } : c))
    await fetch('/studio/api/follow', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hideName }),
    }).catch(() => null)
  }
  if (!d?.artists.length) return null
  return (
    <section className="wrap my-sec" id="following">
      <p className="label">팔로우 중 · {d.artists.length}</p>
      <ul className="chips my-follow__artists">
        {d.artists.map((a) => (
          <li key={a.id}>
            <Link className="chip" href={`/artists/${encodeURIComponent(a.slug)}`}>
              {a.name}
            </Link>
          </li>
        ))}
      </ul>
      {d.feed.length ? (
        <ul className="my-feed">
          {d.feed.map((f, i) => (
            <li key={i}>
              <Link href={f.href}>
                <span className={`my-feed__tag${f.kind === 'release' ? ' is-rel' : ''}`}>
                  {f.kind === 'release' ? '새 발매' : '소식'}
                </span>
                <span className="my-feed__text">
                  <strong>{f.artist}</strong> {f.kind === 'release' ? f.text.replace(/^새 발매 · /, '') : f.text}
                </span>
                <span className="muted small">{day(f.at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">팔로우한 아티스트의 새 소식 · 새 발매가 여기 모여요.</p>
      )}
      <label className="my-follow__hide">
        <input type="checkbox" checked={d.hideName} onChange={(e) => setHide(e.target.checked)} />
        <span>아티스트의 팔로워 목록에서 내 이름 숨기기 (기본은 공개)</span>
      </label>
    </section>
  )
}
