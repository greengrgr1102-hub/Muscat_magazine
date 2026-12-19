'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'

const MAX = 1000
const REASON: Record<string, string> = {
  limit: '한 아티스트에게는 하루 3통까지 보낼 수 있어요. 내일 다시 보내 주세요.',
  blocked: '이 아티스트에게는 편지를 보낼 수 없어요.',
  closed: '지금은 이 아티스트가 팬레터를 받지 않아요.',
  empty: '편지 내용을 적어 주세요.',
  login: '로그인이 풀렸어요. 다시 로그인해 주세요.',
}

// 팬레터 쓰기 — 로그인 전에도 쓸 수 있고, 쓰던 글은 로그인 뒤에도 남아요(이 브라우저에 잠깐 저장)
export function LetterForm({
  artistId,
  artistName,
  back,
  signedIn,
  next,
}: {
  artistId: number
  artistName: string
  back: string
  signedIn: boolean
  next: string
}) {
  const key = `mm_letter_draft_${artistId}`
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [sent, setSent] = useState(false)

  useEffect(() => {
    try {
      const d = window.localStorage.getItem(key)
      if (d) setBody(d)
    } catch {
      /* 무시 */
    }
  }, [key])
  useEffect(() => {
    try {
      if (body) window.localStorage.setItem(key, body)
      else window.localStorage.removeItem(key)
    } catch {
      /* 무시 */
    }
  }, [key, body])

  async function send() {
    if (!body.trim() || busy) return
    setBusy(true)
    setMsg('')
    const r = await fetch('/studio/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ artistId, body }),
    }).catch(() => null)
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; reason?: string } | null
    setBusy(false)
    if (j?.ok) {
      setSent(true)
      setBody('')
      return
    }
    setMsg(REASON[j?.reason || ''] || '보내지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  }

  if (sent)
    return (
      <div className="letter-done">
        <p className="h-md">편지를 보냈어요.</p>
        <p className="muted">
          {artistName}님이 답장하면 My Room 「보낸 팬레터」에 답장이 달리고 사람 아이콘에 초록 점이
          떠요.
        </p>
        <p className="letter-done__links">
          <Link href={back} className="text-btn">
            아티스트 페이지로
          </Link>
          <Link href="/my#letters" className="text-btn">
            보낸 팬레터 보기
          </Link>
        </p>
      </div>
    )

  return (
    <div className="letter-form">
      <textarea
        className="studio-input letter-form__input"
        rows={10}
        maxLength={MAX}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={`${artistName}님에게 하고 싶은 말을 적어 주세요.`}
        aria-label="팬레터 내용"
      />
      <div className="letter-form__meta">
        <span>글만 보낼 수 있어요</span>
        <span>
          {body.length.toLocaleString()} / {MAX.toLocaleString()}
        </span>
      </div>
      {signedIn ? (
        <button
          type="button"
          className="studio-btn studio-btn--dark letter-form__send"
          disabled={!body.trim() || busy}
          onClick={send}
        >
          {busy ? '보내는 중…' : '보내기'}
        </button>
      ) : (
        <a
          className="studio-btn studio-btn--dark letter-form__send"
          href={`/auth/google?next=${encodeURIComponent(next)}`}
        >
          구글로 로그인하고 보내기
        </a>
      )}
      {msg ? (
        <p className="form-error" role="alert">
          {msg}
        </p>
      ) : null}
      <div className="studio-note">
        · 한 아티스트에게 하루 3통까지
        <br />· 욕설 · 광고는 신고되면 지워지고, 아티스트가 차단할 수 있어요
      </div>
      {signedIn ? null : (
        <div className="letter-form__login">
          <strong>로그인하지 않았다면</strong>
          <span>
            「보내기」 대신 「구글로 로그인하고 보내기」가 보여요. 쓰던 글은 로그인 뒤에도 남아요.
          </span>
        </div>
      )}
    </div>
  )
}
