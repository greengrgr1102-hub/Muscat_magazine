'use client'
import { useState } from 'react'
import { myPlaylist, type Song } from '@/lib/myPlaylist'

// 발매 페이지 — 전곡 듣기(공유 재생바) · 받기(0원) · 트랙 하나 듣기
export function ReleasePlay({ songs, label, index = 0, children, className }: {
  songs: Song[]
  label: string
  index?: number
  children: React.ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      className={className}
      disabled={!songs.length}
      onClick={() => myPlaylist.play(songs, index, label)}
    >
      {children}
    </button>
  )
}

type File = { n: number; title: string; wav: string | null; mp3: string | null }
export function ReleaseGet({ releaseId, price, signedIn, owned }: {
  releaseId: number
  price: number
  signedIn: boolean
  owned: boolean
}) {
  const [files, setFiles] = useState<File[] | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  if (price > 0 && !owned)
    return (
      <div className="rel-buy">
        <button type="button" className="rel-buy__btn" disabled>
          곧 구매할 수 있어요
        </button>
        <p className="rel-buy__note">
          ₩{price.toLocaleString('ko-KR')} 이상 · 결제는 준비 중이에요. 지금은 전곡 듣기만 돼요.
        </p>
      </div>
    )
  async function get() {
    if (!signedIn) {
      window.location.href = `/auth/google?next=${encodeURIComponent(location.pathname)}`
      return
    }
    setBusy(true)
    setMsg('')
    const r = await fetch('/studio/api/get', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ release: releaseId }),
    }).catch(() => null)
    const j = await r?.json().catch(() => null)
    setBusy(false)
    if (j?.ok) setFiles(j.files)
    else setMsg('받지 못했어요. 다시 시도해 주세요.')
  }
  return (
    <div className="rel-buy">
      {files ? (
        <>
          <p className="rel-buy__done">내 컬렉션에 담았어요. 곡마다 받을 수 있어요.</p>
          <ol className="rel-files">
            {files.map((f) => (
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
        </>
      ) : (
        <button type="button" className="rel-buy__btn" disabled={busy} onClick={get}>
          {owned ? '다시 받기' : signedIn ? '무료로 받기' : '무료로 받기 (로그인)'}
        </button>
      )}
      <p className="rel-buy__note">
        {owned ? '이미 내 컬렉션에 있어요.' : '₩0 · 아티스트가 무료로 열었어요. WAV · MP3로 받아요.'}
      </p>
      {msg ? <p className="form-error">{msg}</p> : null}
    </div>
  )
}
