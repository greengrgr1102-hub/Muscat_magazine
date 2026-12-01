'use client'
import { myAlbums, useMyAlbumKeys } from '@/lib/myAlbums'
import { toast } from '@/lib/toast'
import { sendTrack } from './Track'

const HEART = 'M12 20.2s-7.2-4.5-7.2-10.2a4.1 4.1 0 0 1 7.2-2.7 4.1 4.1 0 0 1 7.2 2.7c0 5.7-7.2 10.2-7.2 10.2z'

/** 앨범 하트 — 누르면 「내가 좋아요한 앨범」에 넣고 빼요. 몇 명이 눌렀는지는 익명으로 세요(숫자는 관리자만). */
export function AlbumHeart({
  keys,
  title,
  variant = 'full',
}: {
  /** 같은 앨범으로 묶이는 커버 키들 (첫 번째가 대표) */
  keys: string[]
  title: string
  /** full = 글자가 있는 버튼(앨범 페이지) · card = 앨범 카드 위의 작은 하트 */
  variant?: 'full' | 'card'
}) {
  const mine = useMyAlbumKeys()
  const on = keys.some((k) => mine.includes(k))
  const onClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const r = myAlbums.toggle(keys)
    sendTrack({ kind: 'albumlike', key: r.counted, on: r.on })
    if (r.on)
      toast({
        text: '좋아요한 앨범에 담았어요',
        href: '/picks/albums?sort=mine',
        hrefLabel: '보러 가기',
        undo: () => {
          myAlbums.toggle(keys)
          sendTrack({ kind: 'albumlike', key: r.counted, on: false })
        },
      })
  }
  const svg = (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d={HEART} fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
  if (variant === 'card')
    return (
      <button
        type="button"
        className={`palb__heart${on ? ' palb__heart--on' : ''}`}
        aria-pressed={on}
        aria-label={on ? `${title} 좋아요 취소` : `${title} 좋아요`}
        title={on ? '좋아요 취소' : '좋아요'}
        onClick={onClick}
      >
        {svg}
      </button>
    )
  return (
    <button
      type="button"
      className={`add-btn heart-btn${on ? ' add-btn--on' : ''}`}
      aria-pressed={on}
      aria-label={on ? `${title} 좋아요 취소` : `${title} 좋아요`}
      title={on ? '좋아요 취소' : '좋아요 — 좋아요한 앨범에 담아요'}
      onClick={onClick}
    >
      {svg}
      <span>{on ? '좋아요함' : '좋아요'}</span>
    </button>
  )
}
