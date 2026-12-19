'use client'
import { useEffect, useState } from 'react'
import { day } from './StudioPosts'

type Letter = {
  id: number
  sender: number | null
  from: string
  body: string
  reply: string | null
  createdAt: string
  repliedAt: string | null
  read: boolean
  reported: boolean
  blocked: boolean
}
const MAX = 1000

// 스튜디오 「팬레터」 — 피그마 PC2: 왼쪽 편지 목록 카드, 오른쪽 편지 · 답장 카드
export function StudioLetters({ initial }: { initial: Letter[] }) {
  const [letters, setLetters] = useState(initial)
  const [openId, setOpenId] = useState<number | null>(initial[0]?.id ?? null)
  const [draft, setDraft] = useState(initial[0]?.reply || '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const open = letters.find((l) => l.id === openId) || null
  const unread = letters.filter((l) => !l.read).length

  async function act(id: number, action: string, extra: Record<string, unknown> = {}) {
    const r = await fetch('/studio/api/letters', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, ...extra }),
    }).catch(() => null)
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; letter?: Letter } | null
    if (!j?.ok || !j.letter) return null
    const next = j.letter
    setLetters((cur) =>
      cur.map((l) =>
        l.id === next.id
          ? next
          : (action === 'block' || action === 'unblock') && l.sender && l.sender === next.sender
            ? { ...l, blocked: next.blocked }
            : l,
      ),
    )
    return next
  }

  // 처음 열린 편지도 읽음으로
  useEffect(() => {
    const first = initial[0]
    if (first && !first.read) act(first.id, 'read')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function choose(l: Letter) {
    setOpenId(l.id)
    setDraft(l.reply || '')
    setMsg('')
    if (!l.read) act(l.id, 'read')
  }

  async function sendReply() {
    if (!open || busy) return
    setBusy(true)
    const done = await act(open.id, 'reply', { reply: draft })
    setBusy(false)
    setMsg(
      done
        ? draft.trim()
          ? '답장을 보냈어요.'
          : '답장을 지웠어요.'
        : '보내지 못했어요. 다시 시도해 주세요.',
    )
  }

  const header = (
    <>
      <div className="studio-title">
        <h1>팬레터</h1>
        {unread ? <span className="studio-badge">새 편지 {unread}</span> : null}
      </div>
      <p className="studio-desc">
        편지와 답장은 보낸 분과 나만 볼 수 있어요. 답장은 안 해도 괜찮아요.
      </p>
    </>
  )

  if (!letters.length)
    return (
      <>
        {header}
        <div className="studio-card">
          <p className="studio-hint">
            아직 받은 팬레터가 없어요. 팬이 아티스트 페이지의 「팬레터 보내기」로 편지를 보내면
            여기에 와요.
          </p>
        </div>
      </>
    )

  return (
    <>
      {header}
      <div className="studio-grid studio-grid--letters">
        <div className="studio-card studio-card--letters">
          <ul className="studio-letters">
            {letters.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  className={`studio-letter${l.id === openId ? ' is-on' : ''}`}
                  onClick={() => choose(l)}
                >
                  <span className="studio-letter__top">
                    <strong>{l.from}</strong>
                    {l.read ? null : <span className="studio-dot" aria-label="새 편지" />}
                    <span className="studio-letter__date">{day(l.createdAt)}</span>
                  </span>
                  <span className="studio-letter__ex">{l.body}</span>
                  {l.reply ? <span className="studio-letter__state">답장함</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="studio-card studio-card--read">
          {open ? (
            <>
              <p className="studio-read__from">
                {open.from} · {day(open.createdAt)}
              </p>
              <p className="studio-read__body">{open.body}</p>
              <hr className="studio-rule" />
              <h2 className="studio-card__h">답장</h2>
              <textarea
                className="studio-input"
                rows={4}
                maxLength={MAX}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  open.sender
                    ? `${open.from}님에게 답장을 써 보세요. 안 해도 괜찮아요.`
                    : '탈퇴한 회원이라 답장을 받을 수 없어요.'
                }
                disabled={open.blocked || !open.sender}
                aria-label="답장"
              />
              <div className="studio-actions">
                <button
                  type="button"
                  className="studio-btn studio-btn--dark"
                  disabled={
                    busy ||
                    open.blocked ||
                    !open.sender ||
                    draft.trim() === (open.reply || '').trim()
                  }
                  onClick={sendReply}
                >
                  {busy ? '보내는 중…' : open.reply ? '답장 고치기' : '답장 보내기'}
                </button>
                <span className="studio-count">
                  {draft.length.toLocaleString()} / {MAX.toLocaleString()}
                </span>
                <span className="studio-read__act">
                  {open.reported ? (
                    <span>신고함</span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm('이 편지를 신고할까요? 에디터가 확인하고 처리해요.'))
                          await act(open.id, 'report')
                      }}
                    >
                      신고
                    </button>
                  )}
                  {open.sender ? (
                    <>
                      {' · '}
                      <button
                        type="button"
                        onClick={async () => {
                          const block = !open.blocked
                          if (
                            window.confirm(
                              block
                                ? `${open.from}님을 차단할까요? 차단하면 이 분은 더 이상 편지를 보낼 수 없어요.`
                                : `${open.from}님 차단을 풀까요?`,
                            )
                          )
                            await act(open.id, block ? 'block' : 'unblock')
                        }}
                      >
                        {open.blocked ? '차단 풀기' : '이 분 차단'}
                      </button>
                    </>
                  ) : null}
                </span>
              </div>
              {msg ? (
                <p className="studio-msg" role="status">
                  {msg}
                </p>
              ) : null}
              <p className="studio-note">
                답장하면 {open.from}님 My Room 「보낸 팬레터」에 답장과 알림 점이 떠요. 보낸 뒤에도
                고쳐 쓸 수 있어요.
              </p>
            </>
          ) : (
            <p className="studio-hint">왼쪽에서 편지를 고르면 여기에서 읽고 답장할 수 있어요.</p>
          )}
        </div>
      </div>
    </>
  )
}
