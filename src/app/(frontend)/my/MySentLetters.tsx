'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { setFlags } from '@/lib/memberFlags'

type Sent = {
  id: number
  artist: { name: string; slug: string }
  body: string
  createdAt: string
  read: boolean
  reply: string | null
  repliedAt: string | null
  newReply: boolean
}
const day = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Seoul',
  }).format(new Date(iso))

// My Room 「보낸 팬레터」 — 아티스트 답장이 달리면 여기서 봐요 (본 뒤 초록 점이 꺼져요)
export function MySentLetters() {
  const [docs, setDocs] = useState<Sent[] | null>(null)
  useEffect(() => {
    let stop = false
    fetch('/studio/api/sent', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { docs?: Sent[] } | null) => {
        if (stop) return
        const list = j?.docs || []
        setDocs(list)
        if (list.some((d) => d.newReply)) {
          // 화면에 보여 줬으니 「봤음」으로 표시 (새 답장 표시는 이번 화면에서는 그대로 둬요)
          fetch('/studio/api/sent', { method: 'POST' })
            .then(() => setFlags({ reply: 0 }))
            .catch(() => null)
        } else setFlags({ reply: 0 })
      })
      .catch(() => setDocs([]))
    return () => {
      stop = true
    }
  }, [])
  if (!docs?.length) return null
  return (
    <section className="wrap my-sec" id="letters">
      <p className="label">
        보낸 팬레터
        {docs.some((d) => d.newReply) ? (
          <span className="my-letters__dot" aria-label="새 답장" />
        ) : null}
      </p>
      <ul className="my-letters">
        {docs.map((d) => (
          <li key={d.id}>
            <p className="my-letters__top">
              <Link href={`/artists/${encodeURIComponent(d.artist.slug)}`}>
                {d.artist.name}에게
              </Link>
              <span>{day(d.createdAt)}</span>
            </p>
            <p className="my-letters__body">{d.body}</p>
            {d.reply ? (
              <div className="my-letters__reply">
                <p className="my-letters__rt">
                  ↳ {d.artist.name}의 답장
                  {d.newReply ? <span className="my-letters__new">새 답장</span> : null}
                </p>
                <p className="my-letters__body">{d.reply}</p>
              </div>
            ) : (
              <p className="my-letters__state">{d.read ? '읽음 · 답장 없음' : '아직 안 읽음'}</p>
            )}
          </li>
        ))}
      </ul>
      <p className="my-letters__hint">답장이 오면 머리말 사람 아이콘에 초록 점이 떠요.</p>
    </section>
  )
}
