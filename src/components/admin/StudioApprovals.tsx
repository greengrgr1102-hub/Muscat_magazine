'use client'
import { useCallback, useEffect, useState } from 'react'

// 관리자 「스튜디오 신청」 목록 위 — 피그마 PC3: 대기 · 승인 · 거절 칩 + 한 줄씩 승인/거절 버튼
type Req = {
  id: number
  status: 'pending' | 'approved' | 'rejected'
  verified?: boolean
  member?: { email?: string; name?: string } | number | null
  artist?: { name?: string } | number | null
  newArtistName?: string | null
  snsUrl?: string
  verifyCode?: string | null
  note?: string | null
  createdAt: string
}
type Status = Req['status']
const LABEL: Record<Status, string> = { pending: '대기', approved: '승인', rejected: '거절' }
const GREEN = '#008a47'
const TINT = 'rgba(0,191,99,0.12)'

const mask = (e?: string) => {
  if (!e) return '탈퇴한 회원'
  const [id, host] = e.split('@')
  return `${id.slice(0, 1)}•••@${host || ''}`
}
const md = (iso: string) => {
  const d = new Date(iso)
  return `${d.getMonth() + 1}.${d.getDate()}`
}
const snsHref = (s?: string) =>
  !s ? '' : s.startsWith('@') ? `https://instagram.com/${s.slice(1)}` : s

const pill = (on: boolean): React.CSSProperties => ({
  padding: '8px 16px',
  borderRadius: 999,
  border: `1px solid ${on ? 'var(--theme-text)' : 'var(--theme-elevation-200)'}`,
  background: on ? 'var(--theme-text)' : 'transparent',
  color: on ? 'var(--theme-bg)' : 'var(--theme-text)',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
})
const btn = (dark: boolean): React.CSSProperties => ({
  ...pill(dark),
  padding: '6px 14px',
  fontSize: 12,
})
const th: React.CSSProperties = {
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 500,
  color: 'var(--theme-elevation-500)',
  padding: '12px',
  background: 'var(--theme-elevation-50)',
}
const td: React.CSSProperties = {
  padding: '14px 12px',
  fontSize: 13,
  borderBottom: '1px solid var(--theme-elevation-100)',
  verticalAlign: 'middle',
}

export function StudioApprovals() {
  const [tab, setTab] = useState<Status>('pending')
  const [docs, setDocs] = useState<Req[]>([])
  const [counts, setCounts] = useState<Record<Status, number>>({
    pending: 0,
    approved: 0,
    rejected: 0,
  })
  const [busy, setBusy] = useState<number | null>(null)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const q = (s: Status, limit: number) =>
      fetch(
        `/api/studio-requests?where[status][equals]=${s}&limit=${limit}&depth=1&sort=-createdAt`,
        {
          credentials: 'include',
        },
      ).then((r) => r.json())
    const [p, a, r] = await Promise.all([q('pending', 50), q('approved', 50), q('rejected', 50)])
    setCounts({ pending: p.totalDocs || 0, approved: a.totalDocs || 0, rejected: r.totalDocs || 0 })
    setDocs(({ pending: p, approved: a, rejected: r }[tab].docs || []) as Req[])
  }, [tab])
  useEffect(() => {
    load()
  }, [load])

  async function decide(d: Req, status: Status) {
    let rejectReason: string | undefined
    if (status === 'rejected') {
      const r = window.prompt('거절 이유 (신청한 분의 화면에 보여요, 비워도 돼요)', '')
      if (r === null) return
      rejectReason = r
    } else if (
      !window.confirm(
        `${d.snsUrl} 에서 인증 코드 ${d.verifyCode || ''} DM을 받았나요?\n승인하면 ${
          typeof d.artist === 'object' && d.artist?.name
            ? `「${d.artist.name}」`
            : `새 페이지 「${d.newArtistName}」를 만들고`
        } 스튜디오가 열려요.`,
      )
    )
      return
    setBusy(d.id)
    setMsg('')
    const res = await fetch(`/api/studio-requests/${d.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        status === 'approved' ? { status, verified: true } : { status, rejectReason },
      ),
    }).catch(() => null)
    setBusy(null)
    if (!res?.ok) {
      const j = await res?.json().catch(() => null)
      setMsg(j?.errors?.[0]?.message || '저장하지 못했어요. 다시 시도해 주세요.')
      return
    }
    setMsg(status === 'approved' ? '승인했어요. 스튜디오가 열렸어요.' : '거절했어요.')
    load()
  }

  return (
    <div style={{ margin: '0 0 32px' }}>
      <div style={{ display: 'flex', gap: 8, margin: '8px 0 16px' }}>
        {(['pending', 'approved', 'rejected'] as Status[]).map((s) => (
          <button key={s} type="button" style={pill(tab === s)} onClick={() => setTab(s)}>
            {LABEL[s]} {counts[s]}
          </button>
        ))}
      </div>
      {msg ? <p style={{ color: GREEN, fontSize: 13, margin: '0 0 12px' }}>{msg}</p> : null}
      {docs.length ? (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={th}>신청 회원 (구글)</th>
              <th style={th}>아티스트 페이지</th>
              <th style={th}>공식 SNS · 인증 코드</th>
              <th style={th}>메모</th>
              <th style={th}>신청일</th>
              <th style={th} />
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => {
              const artist = typeof d.artist === 'object' && d.artist?.name ? d.artist.name : null
              const email = typeof d.member === 'object' ? d.member?.email : undefined
              return (
                <tr key={d.id}>
                  <td style={td}>{mask(email)}</td>
                  <td style={td}>
                    {artist || (
                      <>
                        {d.newArtistName}{' '}
                        <span
                          style={{
                            fontSize: 11,
                            color: GREEN,
                            background: TINT,
                            padding: '2px 6px',
                            borderRadius: 999,
                          }}
                        >
                          새 페이지
                        </span>
                      </>
                    )}
                  </td>
                  <td style={td}>
                    <a
                      href={snsHref(d.snsUrl)}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: GREEN }}
                    >
                      {d.snsUrl}
                    </a>
                    <div style={{ fontFamily: 'monospace', fontSize: 12, marginTop: 4 }}>
                      {d.verifyCode}
                      {d.verified ? <span style={{ color: GREEN }}> · 확인함 ✓</span> : null}
                    </div>
                  </td>
                  <td style={{ ...td, maxWidth: 260 }}>{d.note || '—'}</td>
                  <td style={td}>{md(d.createdAt)}</td>
                  <td style={{ ...td, whiteSpace: 'nowrap', textAlign: 'right' }}>
                    {d.status === 'pending' ? (
                      <span style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          style={btn(true)}
                          disabled={busy === d.id}
                          onClick={() => decide(d, 'approved')}
                        >
                          승인
                        </button>
                        <button
                          type="button"
                          style={btn(false)}
                          disabled={busy === d.id}
                          onClick={() => decide(d, 'rejected')}
                        >
                          거절
                        </button>
                      </span>
                    ) : (
                      <a
                        href={`/admin/collections/studio-requests/${d.id}`}
                        style={{ fontSize: 12 }}
                      >
                        열기
                      </a>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : (
        <p style={{ fontSize: 13, color: 'var(--theme-elevation-500)' }}>
          {LABEL[tab]} 상태인 신청이 없어요.
        </p>
      )}
      <div
        style={{
          marginTop: 20,
          padding: '16px 18px',
          borderRadius: 10,
          background: TINT,
          fontSize: 13,
          lineHeight: 1.8,
          maxWidth: 740,
        }}
      >
        <strong style={{ color: GREEN }}>승인하면</strong>
        <br />· 그 회원이 아티스트 페이지 주인이 되고 머리말에 Studio 메뉴가 생겨요
        <br />· 페이지가 없는 신인이면 「새 페이지」 이름으로 아티스트 페이지가 먼저 만들어져요
        <br />· 주인 해제 · 다른 회원으로 바꾸기는 회원 화면의 「스튜디오」 칸에서
      </div>
      <p style={{ fontSize: 12, color: 'var(--theme-elevation-500)', margin: '28px 0 0' }}>
        아래는 전체 신청 목록이에요 (자세히 보거나 고칠 때).
      </p>
    </div>
  )
}
