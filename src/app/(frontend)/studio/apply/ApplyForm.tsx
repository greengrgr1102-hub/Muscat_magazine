'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

export type StudioStatus = {
  studio: { name: string; slug: string } | null
  instagram: string
  request: {
    status: 'pending' | 'approved' | 'rejected'
    artist: string
    isNew?: boolean
    sns: string
    code: string
    reason: string
    createdAt: string
  } | null
}
type Found = { id: number; name: string; slug: string }

const REASON: Record<string, string> = {
  sns: '공식 SNS 주소나 @아이디를 다시 확인해 주세요.',
  email: '연락 메일 주소를 다시 확인해 주세요.',
  pending: '이미 확인 중인 신청이 있어요.',
  artist: '아티스트 페이지를 고르거나, 페이지가 없으면 활동 이름을 적어 주세요.',
  listen: '음악 링크는 https://로 시작하는 주소로 적어 주세요.',
}

export async function loadStudioStatus(): Promise<StudioStatus | null> {
  const r = await fetch('/studio/api/apply', { cache: 'no-store' }).catch(() => null)
  return r?.ok ? ((await r.json()) as StudioStatus) : null
}

/** 인스타그램 주소에서 @아이디 */
export const igHandle = (url: string) => {
  const m = /instagram\.com\/([\w.]+)/i.exec(url || '')
  return m ? `@${m[1]}` : '머스캣 인스타그램'
}

// 스튜디오 신청서 — 확인 중이면 인증 코드와 보내는 방법을 보여 줘요
export function ApplyForm() {
  const [st, setSt] = useState<StudioStatus | null>(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found[]>([])
  const [pick, setPick] = useState<Found | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [listen, setListen] = useState('')
  const [sns, setSns] = useState('')
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = () => loadStudioStatus().then((j) => j && setSt(j))
  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    if (pick || q.trim().length < 1) {
      setFound([])
      return
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      fetch(`/studio/api/artists?q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((j: { docs?: Found[] }) => setFound(j.docs || []))
        .catch(() => setFound([]))
    }, 250)
  }, [q, pick])

  async function apply() {
    if (!ready || busy) return
    setBusy(true)
    setMsg('')
    const r = await fetch('/studio/api/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        isNew ? { newName, listen, sns, email, note } : { artistId: pick?.id, sns, email, note },
      ),
    }).catch(() => null)
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; reason?: string } | null
    setBusy(false)
    if (j?.ok) return load()
    setMsg(REASON[j?.reason || ''] || '신청하지 못했어요. 다시 시도해 주세요.')
  }

  async function cancel() {
    if (!window.confirm('신청을 취소할까요? 다시 신청하면 새 인증 코드가 나와요.')) return
    await fetch('/studio/api/apply', { method: 'DELETE' }).catch(() => null)
    load()
  }

  if (!st) return <p className="muted small">불러오는 중…</p>

  if (st.studio)
    return (
      <div className="studio-invite my-studio">
        <p>
          <strong>{st.studio.name}</strong> 스튜디오가 열려 있어요.
        </p>
        <Link href="/studio" className="btn btn--filled">
          <span>Studio 열기</span>
        </Link>
      </div>
    )

  const req = st.request
  const ig = igHandle(st.instagram)
  const ready = (isNew ? newName.trim() : pick) && sns.trim()

  if (req?.status === 'pending')
    return (
      <div className="studio-invite studio-verify">
        <p className="label">인증을 기다리고 있어요</p>
        <h2 className="h-md studio-invite__h">{req.artist} · 스튜디오 신청</h2>
        {req.isNew ? (
          <p className="small studio-new-note">
            사이트에 아직 페이지가 없는 아티스트예요. 승인되면 <strong>{req.artist}</strong>{' '}
            페이지가 새로 만들어져요.
          </p>
        ) : null}
        <p className="studio-invite__desc">
          적어 주신 공식 SNS <strong>{req.sns}</strong> 계정에서 아래 코드를 {ig}로 DM 보내 주세요.
          에디터가 공식 계정에서 온 걸 확인하면 스튜디오가 열리고, 머리말에 Studio가 생겨요.
        </p>
        <div className="studio-code">
          <code>{req.code}</code>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => {
              navigator.clipboard?.writeText(req.code).then(() => setCopied(true))
            }}
          >
            <span>{copied ? '복사했어요' : '코드 복사'}</span>
          </button>
          {st.instagram ? (
            <a className="btn btn--filled" href={st.instagram} target="_blank" rel="noreferrer">
              <span>{ig} 열기</span>
            </a>
          ) : null}
        </div>
        <p className="small muted">
          인스타그램이 없으면 X · 유튜브 등 적어 주신 공식 계정에 이 코드를 잠깐 올려 두셔도 돼요
          (확인 후 지워도 돼요).
        </p>
        <button type="button" className="text-btn small" onClick={cancel}>
          신청 취소하고 다시 쓰기
        </button>
      </div>
    )

  return (
    <div className="studio-apply">
      {req?.status === 'rejected' ? (
        <p className="studio-invite__desc">
          {req.artist} 스튜디오 신청이 승인되지 않았어요.{req.reason ? ` (${req.reason})` : ''} 다시
          신청할 수 있어요.
        </p>
      ) : null}
      <div className="my-studio__form">
        {isNew ? (
          <div className="my-studio__field">
            <span className="small">1. 활동 이름 (사이트에 새 페이지로 만들어져요)</span>
            <input
              className="studio-input studio-input--line"
              value={newName}
              maxLength={80}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="아티스트 · 밴드 이름"
            />
            <input
              className="studio-input studio-input--line"
              value={listen}
              onChange={(e) => setListen(e.target.value)}
              placeholder="음악 들을 수 있는 링크 (선택) — 스포티파이 · 멜론 · 유튜브 등"
            />
            <button
              type="button"
              className="text-btn small studio-new-toggle"
              onClick={() => setIsNew(false)}
            >
              ← 사이트에 있는 내 페이지 찾기
            </button>
          </div>
        ) : (
          <label className="my-studio__field">
            <span className="small">1. 내 아티스트 페이지</span>
            {pick ? (
              <span className="my-studio__pick">
                {pick.name}
                <button type="button" className="text-btn" onClick={() => setPick(null)}>
                  바꾸기
                </button>
              </span>
            ) : (
              <>
                <input
                  className="studio-input studio-input--line"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="아티스트 이름 검색"
                />
                {found.length ? (
                  <ul className="my-studio__found">
                    {found.map((a) => (
                      <li key={a.id}>
                        <button type="button" onClick={() => setPick(a)}>
                          {a.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : q.trim() ? (
                  <span className="small muted">검색 결과가 없어요.</span>
                ) : null}
              </>
            )}
          </label>
        )}
        {!isNew && !pick ? (
          <button
            type="button"
            className="studio-new-toggle studio-new-toggle--box"
            onClick={() => {
              setIsNew(true)
              setNewName(q.trim())
            }}
          >
            <strong>아직 사이트에 내 페이지가 없어요</strong>
            <span>
              신인이어도 괜찮아요. 활동 이름을 적고 신청하면, 승인할 때 페이지를 새로 만들어 드려요
              →
            </span>
          </button>
        ) : null}
        <label className="my-studio__field">
          <span className="small">2. 공식 SNS 계정</span>
          <input
            className="studio-input studio-input--line"
            value={sns}
            onChange={(e) => setSns(e.target.value)}
            placeholder="예: instagram.com/band_official 또는 @band_official"
          />
          <span className="small muted">이 계정에서 인증 코드를 보내 주셔야 해요.</span>
        </label>
        <label className="my-studio__field">
          <span className="small">연락 메일 (선택)</span>
          <input
            className="studio-input studio-input--line"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="에디터가 연락드릴 곳"
          />
        </label>
        <label className="my-studio__field">
          <span className="small">메모 (선택)</span>
          <textarea
            className="studio-input"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="예: 본인이에요 / 소속사 매니저예요"
          />
        </label>
        {msg ? <p className="form-error">{msg}</p> : null}
        <div className="studio-compose__btns">
          <button
            type="button"
            className="btn btn--filled"
            disabled={!ready || busy}
            onClick={apply}
          >
            <span>{busy ? '보내는 중…' : '신청하고 인증 코드 받기'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
