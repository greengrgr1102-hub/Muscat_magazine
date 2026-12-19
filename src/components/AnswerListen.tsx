'use client'
import { useState } from 'react'
import { SpotifyEmbed } from './SpotifyEmbed'
import type { ListenItem } from '@/lib/listen'

// 인터뷰 답 바로 아래의 "바로 듣기" 플레이어.
// YouTube는 누르기 전까지 썸네일만 보여 줘서 페이지가 무거워지지 않게 해요.
function YouTubeLite({ id, title }: { id: string; title: string }) {
  const [on, setOn] = useState(false)
  return (
    <div className="answer-listen__yt">
      {on ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setOn(true)} aria-label={`${title} 재생`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
          <span className="answer-listen__play" aria-hidden>
            ▶
          </span>
        </button>
      )}
    </div>
  )
}

export function AnswerListen({ items, title }: { items: ListenItem[]; title: string }) {
  if (!items.length) return null
  return (
    <div className="answer-listen">
      {items.map((it) =>
        it.kind === 'spotify' ? (
          <SpotifyEmbed key={`s${it.id}`} embed={it.embed} title={title} height={it.type === 'track' ? 80 : 152} />
        ) : (
          <YouTubeLite key={`y${it.id}`} id={it.id} title={title} />
        ),
      )}
    </div>
  )
}
