'use client'
import { useState } from 'react'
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

// 스튜디오 — 팬레터함: 목록에서 고르면 읽음, 답장 쓰기·고치기, 신고·차단
export function StudioLetters({ initial }: { initial: Letter[] }) {
  const [letters, setLetters] = useState(initial)
  const [openId, setOpenId] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const open = letters.find((l) => l.id === openId) || null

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
          : action === 'block' || action === 'unblock'
            ? // 같은 분이 보낸 다른 편지도 차단 표시를 맞춰요
              l.sender && l.sender === next.sender
              ? { ...l, blocked: next.blocked }
              : l
            : l,
      ),
    )
    return next
  }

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
    setMsg(done ? (draft.trim() ? '답장을 보냈어요.' : '답장을 지웠어요.') : '보내지 못했어요. 다시 시도해 주세요.')
  }

  if (!letters.length)
    return (
      <p className="muted studio-empty">
        아직 받은 팬레터가 없어요. 팬이 아티스트 페이지의 「팬레터 보내기」로 편지를 보내면 여기에 와요.
      </p>
    )

  return (
    <div className="studio-cols studio-cols--letters">
      <div className="studio-list">
        <p className="label">편지 목록 · {letters.length}</p>
        <ul className="studio-letters">
          {letters.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                className={`studio-letter${l.id === openId ? ' is-on' : ''}${l.read ? '' : ' is-new'}`}
                onClick={() => choose(l)}
              >
                <span className="studio-letter__top">
                  <span className="studio-letter__from">
                    {l.read ? null : <span className="studio-letter__dot" aria-label="새 편지" />}
                    {l.from}
                  </span>
                  <span className="small muted">{day(l.createdAt)}</span>
                </span>
                <span className="studio-letter__ex">{l.body}</span>
                {l.reply ? <span className="small studio-letter__state">답장함</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="studio-read">
        {open ? (
          <>
            <p className="label">
              {open.from} · {day(open.createdAt)}
            </p>
            <p className="studio-read__body">{open.body}</p>
            <p className="label studio-read__label">답장</p>
            <textarea
              className="studio-input"
              rows={5}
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
            <div className="studio-compose__foot">
              <span className="small muted">
                {draft.length.toLocaleString()} / {MAX.toLocaleString()}
              </span>
              <button
                type="button"
                className="btn btn--filled"
                disabled={busy || open.blocked || !open.sender || draft.trim() === (open.reply || '').trim()}
                onClick={sendReply}
              >
                <span>{busy ? '보내는 중…' : open.reply ? '답장 고치기' : '답장 보내기'}</span>
              </button>
            </div>
            {msg ? (
              <p className="small studio-msg" role="status">
                {msg}
              </p>
            ) : null}
            <p className="small muted">
              답장하면 {open.from}님 My Room 「보낸 팬레터」에 답장과 알림 점이 떠요. 보낸 뒤에도 고쳐 쓸 수 있어요.
            </p>
            <p className="studio-read__act">
              {open.reported ? (
                <span className="small muted">신고함 · 에디터가 확인해요</span>
              ) : (
                <button
                  type="button"
                  className="text-btn"
                  onClick={async () => {
                    if (window.confirm('이 편지를 신고할까요? 에디터가 확인하고 처리해요.')) {
                      await act(open.id, 'report')
                    }
                  }}
                >
                  신고
                </button>
              )}
              {open.sender ? (
                <button
                  type="button"
                  className="text-btn"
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
              ) : null}
            </p>
          </>
        ) : (
          <p className="muted small">왼쪽에서 편지를 고르면 여기에서 읽고 답장할 수 있어요.</p>
        )}
      </div>
    </div>
  )
}
