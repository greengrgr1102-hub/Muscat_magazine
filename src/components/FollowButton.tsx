'use client'
import { useEffect, useState } from 'react'

// 아티스트 팔로우 — 피그마 M13. 로그인 안 했으면 My Room 로그인으로 보내요
export function FollowButton({ artistId, initialCount }: { artistId: number; initialCount: number }) {
  const [s, setS] = useState({ following: false, count: initialCount, signedIn: false, ready: false })
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let stop = false
    fetch(`/studio/api/follow?artist=${artistId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!stop && j?.ok) setS({ following: j.following, count: j.count, signedIn: j.signedIn, ready: true })
      })
      .catch(() => null)
    return () => {
      stop = true
    }
  }, [artistId])
  async function toggle() {
    if (!s.signedIn) {
      window.location.href = `/auth/google?next=${encodeURIComponent(location.pathname)}`
      return
    }
    setBusy(true)
    const r = await fetch('/studio/api/follow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ artist: artistId }),
    }).catch(() => null)
    const j = await r?.json().catch(() => null)
    setBusy(false)
    if (j?.ok) setS((c) => ({ ...c, following: j.following, count: j.count }))
  }
  return (
    <span className="follow">
      <button
        type="button"
        className={`follow__btn${s.following ? ' is-on' : ''}`}
        aria-pressed={s.following}
        disabled={busy}
        onClick={toggle}
      >
        {s.following ? '✓ 팔로우 중' : '+ 팔로우'}
      </button>
      <span className="follow__n">
        팔로워 <b>{s.count.toLocaleString('ko-KR')}</b>
      </span>
    </span>
  )
}
