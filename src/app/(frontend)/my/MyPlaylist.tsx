'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '@/lib/copy'
import { ExportPlaylist } from '@/components/ExportPlaylist'
import { myPlaylist, shareUrl, useMyPlaylist } from '@/lib/myPlaylist'
import { toast } from '@/lib/toast'
import { useDragSort } from '@/lib/useDragSort'

const small = (u?: string | null) => (u ? u.replace('ab67616d0000b273', 'ab67616d00004851') : null)

export function MyPlaylist({ asSection = false }: { asSection?: boolean }) {
  const { name, songs, player } = useMyPlaylist()
  const [mounted, setMounted] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const [copied, setCopied] = useState('')
  // 복사가 막힌 브라우저(카톡 등)에서는 직접 복사할 수 있는 창을 띄워요
  const [sheet, setSheet] = useState<{ text: string; title: string } | null>(null)
  useEffect(() => setMounted(true), [])
  useEffect(() => setDraft(name), [name])

  const copy = async (text: string, what: string) => {
    if (await copyText(text)) {
      setCopied(what)
      setTimeout(() => setCopied(''), 2000)
    } else {
      setSheet({ text, title: what === 'link' ? '공유 링크' : '곡 목록' })
    }
  }
  const nowId = player && !player.idle ? player.queue[player.index]?.id : null
  const listRef = useRef<HTMLOListElement>(null)
  const { drag, handle, rowStyle } = useDragSort(listRef, (from, to) => myPlaylist.reorder(from, to))

  return (
    <>
      <section className={asSection ? 'wrap my-sec__title' : 'page-title wrap'} id="liked">
        <p className="label">Liked</p>
        {editing ? (
          <form
            className="my-name"
            onSubmit={(e) => {
              e.preventDefault()
              myPlaylist.rename(draft)
              setEditing(false)
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={40}
              aria-label="플리 이름"
              autoFocus
            />
            <button className="btn btn--filled" type="submit">
              <span>저장</span>
            </button>
          </form>
        ) : (
          <h2 className={asSection ? 'my-sec__h' : 'page-title__h'}>
            <span className={asSection ? 'h-lg' : 'display-lg'}>
              {mounted ? name : '좋아요한 곡'}
            </span>
            <sup className="label">{mounted ? songs.length : 0}</sup>
          </h2>
        )}
        <p className="muted page-title__desc">곡 옆의 하트(♥)를 눌러 모은 곡들이에요.</p>
      </section>

      <section className={asSection ? 'wrap my-sec__body' : 'wrap section'}>
        {mounted && songs.length ? (
          <>
            <div className="my-actions">
              <button className="btn btn--filled" onClick={() => myPlaylist.play(songs, 0, name)}>
                <span>▶ 처음부터 듣기</span>
              </button>
              <button
                className="btn btn--outline"
                onClick={() =>
                  myPlaylist.play(
                    [...songs].sort(() => Math.random() - 0.5),
                    0,
                    name,
                  )
                }
              >
                <span>섞어서 듣기</span>
              </button>
              <button
                className="btn btn--outline"
                onClick={() => copy(shareUrl(name, songs), 'link')}
              >
                <span>{copied === 'link' ? '링크를 복사했어요' : '공유 · 다른 기기로 옮기기'}</span>
              </button>
              <button
                className="btn btn--outline"
                onClick={() =>
                  copy(
                    songs.map((s, i) => `${i + 1}. ${s.artistName} - ${s.track || ''}`).join('\n'),
                    'text',
                  )
                }
              >
                <span>{copied === 'text' ? '목록을 복사했어요' : '곡 목록 복사'}</span>
              </button>
              <ExportPlaylist songs={songs} name={name} />
              <button className="text-btn" onClick={() => setEditing(true)}>
                이름 바꾸기
              </button>
              <button
                className="text-btn"
                onClick={() => {
                  const prev = songs
                  myPlaylist.clear()
                  toast({ text: `좋아요한 곡 ${prev.length}곡을 비웠어요`, undo: () => myPlaylist.addMany(prev) })
                }}
              >
                비우기
              </button>
            </div>

            <ol className={`my-list${drag ? ' is-dragging' : ''}`} ref={listRef}>
              {songs.map((s, i) => (
                <li
                  key={s.id}
                  className={`${nowId === s.id ? 'is-now' : ''}${drag?.from === i ? ' is-drag' : ''}`}
                  style={rowStyle(i)}
                >
                  <span className="my-list__no">{i + 1}</span>
                  <button
                    className="my-list__cover"
                    onClick={() => myPlaylist.play(songs, i, name)}
                    aria-label={`${s.track} 듣기`}
                  >
                    {s.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={small(s.coverUrl) || ''} alt="" width={44} height={44} />
                    ) : null}
                    <span aria-hidden="true">▶</span>
                  </button>
                  <span className="my-list__text">
                    <Link href={`/picks/${s.id}`} className="plist__track">
                      {s.track || 'Untitled'}
                    </Link>
                    <span className="plist__artist">{s.artistName}</span>
                  </span>
                  <span className="my-list__tools">
                    <button
                      type="button"
                      className="drag-grip"
                      aria-label={`${s.track} 순서 옮기기 (끌거나 ↑↓ 키)`}
                      title="끌어서 순서 옮기기"
                      {...handle(i)}
                    >
                      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                        <path d="M2 4h10M2 7h10M2 10h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                      </svg>
                    </button>
                    <button
                      onClick={() => myPlaylist.remove(s.id)}
                      aria-label={`${s.track} 좋아요 취소`}
                    >
                      ✕
                    </button>
                  </span>
                </li>
              ))}
            </ol>
            <p className="small muted my-foot">
              Spotify 계정에 바로 저장하는 건 Spotify 정책상 안 돼요. 「곡 목록 복사」로 옮기거나,
              곡 제목을 눌러 Spotify에서 열 수 있어요.{' '}
            </p>
          </>
        ) : mounted ? (
          <div className="my-empty">
            <p>아직 좋아요한 곡이 없어요.</p>
            <p className="muted">
              Editor&apos;s Picks에서 마음에 드는 곡 옆의 하트(♥)를 누르면 여기에 모여요.
            </p>
            <Link href="/picks" className="btn btn--filled">
              <span>Editor&apos;s Picks 둘러보기</span>
            </Link>
          </div>
        ) : null}
      </section>

      {sheet ? (
        <div
          className="copy-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={`${sheet.title} 복사`}
          onClick={() => setSheet(null)}
        >
          <div className="copy-sheet__box" onClick={(e) => e.stopPropagation()}>
            <p className="label">{sheet.title}</p>
            <p className="small muted">
              이 브라우저에서는 자동 복사가 막혀 있어요. 아래 글을 길게 눌러 「전체 선택 → 복사」해
              주세요.
            </p>
            <textarea
              readOnly
              value={sheet.text}
              onFocus={(e) => e.currentTarget.select()}
              autoFocus
            />
            <div className="my-actions">
              {typeof navigator !== 'undefined' && 'share' in navigator ? (
                <button
                  className="btn btn--filled"
                  onClick={() =>
                    navigator
                      .share(
                        sheet.text.startsWith('http')
                          ? { title: name, url: sheet.text }
                          : { title: name, text: sheet.text },
                      )
                      .catch(() => null)
                  }
                >
                  <span>공유하기</span>
                </button>
              ) : null}
              <button className="btn btn--outline" onClick={() => setSheet(null)}>
                <span>닫기</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
