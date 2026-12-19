'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { setFlags } from '@/lib/memberFlags'

type Status = {
  studio: { name: string; slug: string } | null
  request: {
    status: 'pending' | 'approved' | 'rejected'
    artist: string
    email: string
    reason: string
    createdAt: string
  } | null
}
type Found = { id: number; name: string; slug: string }

// My Room 「아티스트 스튜디오」 — 아티스트라면 여기서 스튜디오를 신청해요
// 신청 → 에디터가 적어 준 공식 메일로 본인 확인 → 승인되면 Studio가 열려요
export function MyStudio() {
  const [st, setSt] = useState<Status | null>(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found[]>([])
  const [pick, setPick] = useState<Found | null>(null)
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = () =>
    fetch('/studio/api/apply', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Status | null) => {
        if (!j) return
        setSt(j)
        setFlags({ studio: j.studio?.slug || null })
      })
      .catch(() => null)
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
    if (!pick || busy) return
    setBusy(true)
    setMsg('')
    const r = await fetch('/studio/api/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ artistId: pick.id, email, note }),
    }).catch(() => null)
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; reason?: string } | null
    setBusy(false)
    if (j?.ok) {
      setOpen(false)
      load()
      return
    }
    setMsg(
      j?.reason === 'email'
        ? '본인 확인 메일 주소를 다시 확인해 주세요.'
        : j?.reason === 'pending'
          ? '이미 확인 중인 신청이 있어요.'
          : '신청하지 못했어요. 다시 시도해 주세요.',
    )
  }

  if (!st) return null

  if (st.studio)
    return (
      <section className="wrap my-sec" id="studio">
        <p className="label">아티스트 스튜디오</p>
        <div className="my-studio">
          <p>
            <strong>{st.studio.name}</strong> 스튜디오가 열려 있어요. 소식을 올리고 팬레터에 답장할 수 있어요.
          </p>
          <Link href="/studio" className="btn btn--filled">
            <span>Studio 열기</span>
          </Link>
        </div>
      </section>
    )

  const req = st.request
  return (
    <section className="wrap my-sec" id="studio">
      <p className="label">아티스트 스튜디오</p>
      {req?.status === 'pending' ? (
        <p className="my-studio__state">
          <strong>{req.artist}</strong> 스튜디오 신청을 확인하고 있어요. 적어 주신 {req.email}로 에디터가 확인 메일을
          보내요. 회신해 주시면 승인돼요.
        </p>
      ) : (
        <>
          {req?.status === 'rejected' ? (
            <p className="my-studio__state">
              {req.artist} 스튜디오 신청이 승인되지 않았어요.{req.reason ? ` (${req.reason})` : ''} 다시 신청할 수 있어요.
            </p>
          ) : (
            <p className="muted small">
              음악을 하시나요? 내 아티스트 페이지에 직접 소식을 올리고 팬레터를 받을 수 있어요.
            </p>
          )}
          {open ? (
            <div className="my-studio__form">
              <label className="my-studio__field">
                <span className="small">내 아티스트 페이지</span>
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
                      <span className="small muted">
                        찾는 페이지가 없으면 <Link href="/contact">Contact</Link>로 알려 주세요. 먼저 페이지를 만들어 드려요.
                      </span>
                    ) : null}
                  </>
                )}
              </label>
              <label className="my-studio__field">
                <span className="small">본인 확인용 공식 · 소속사 메일</span>
                <input
                  className="studio-input studio-input--line"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="SNS나 공식 채널에 적힌 메일이면 좋아요"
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
                <button type="button" className="btn btn--outline" onClick={() => setOpen(false)}>
                  <span>취소</span>
                </button>
                <button
                  type="button"
                  className="btn btn--filled"
                  disabled={!pick || !email.trim() || busy}
                  onClick={apply}
                >
                  <span>{busy ? '보내는 중…' : '신청하기'}</span>
                </button>
              </div>
              <p className="small muted">
                적어 주신 메일로 에디터가 확인 메일을 보내요. 회신이 오면 승인되고, 머리말에 Studio가 생겨요.
              </p>
            </div>
          ) : (
            <button type="button" className="text-btn" onClick={() => setOpen(true)}>
              스튜디오 신청
            </button>
          )}
        </>
      )}
    </section>
  )
}
