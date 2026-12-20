'use client'
import { track } from '@vercel/analytics'
import { useEffect } from 'react'

// 클릭 기록 — Vercel Web Analytics 사용자 지정 이벤트.
// 페이지마다 onClick을 달지 않고, 화면 전체에서 클릭 하나를 듣고 「어디서 무엇을 눌렀는지」로 이벤트를 골라요.
// - 요금제(Pro)상 이벤트 하나에 속성은 2개까지만 보내요.
// - 개인정보는 보내지 않아요: 주소의 첫 부분(메뉴 이름), 글 · 곡 주소(slug), 플랫폼 이름만.
// - 에디터 본인 브라우저(mm_notrack)는 SiteAnalytics의 beforeSend에서 빠져요.

const seg = (path: string, i = 0) => decodeURIComponent(path.split('/').filter(Boolean)[i] || '')

const PLATFORMS: [RegExp, string][] = [
  [/(^|\.)spotify\.com$|spotify\.link$/, 'spotify'],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, 'youtube'],
  [/music\.apple\.com$/, 'apple_music'],
  [/(^|\.)bandcamp\.com$/, 'bandcamp'],
  [/(^|\.)soundcloud\.com$/, 'soundcloud'],
  [/(^|\.)melon\.com$/, 'melon'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)x\.com$|(^|\.)twitter\.com$/, 'x'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
]
const platformOf = (host: string) => PLATFORMS.find(([re]) => re.test(host))?.[1] || host.replace(/^www\./, '')

// 어느 페이지에서 눌렀는지 — 주소 첫 부분 (picks, articles, artists …), 첫 화면은 home
const pageOf = (path: string) => {
  const a = seg(path)
  if (!a) return 'home'
  if (a === 'picks' && seg(path, 1) === 'albums') return 'picks_album'
  return a
}

function onClick(e: MouseEvent) {
  if (e.button !== 0) return
  const t = e.target as Element | null
  if (!t?.closest) return
  const a = t.closest('a[href]') as HTMLAnchorElement | null
  if (!a) return
  let url: URL
  try {
    url = new URL(a.href, location.href)
  } catch {
    return
  }
  const here = location.pathname
  const internal = url.origin === location.origin
  const send = (name: string, data: Record<string, string>) => {
    try {
      track(name, data)
    } catch {
      /* 분석 스크립트가 막힌 브라우저 */
    }
  }

  // 밖으로 나가는 링크 (Spotify · YouTube 등)
  if (!internal) {
    if (/^https?:$/.test(url.protocol)) send('outbound_click', { platform: platformOf(url.hostname), page: pageOf(here) })
    return
  }

  // 상단 메뉴 (PC 머리말 · 모바일 메뉴)
  if (a.closest('.header, .mmenu')) {
    send('nav_click', { item: seg(url.pathname) || 'home' })
    return
  }

  // 인터뷰 · 글 언어 버튼 — from→to 를 한 속성에 (속성 2개 제한)
  if (a.closest('.lang-switch')) {
    const from = a.closest('.lang-switch')?.querySelector('.is-current')?.textContent?.trim() || '?'
    send('lang_switch', { langs: `${from}→${a.textContent?.trim() || '?'}`, slug: seg(url.pathname, 1) })
    return
  }

  const to = seg(url.pathname)
  const toArticle = to === 'articles' && seg(url.pathname, 1)

  // More from this artist / More articles
  if (toArticle && a.closest('[data-ev-zone="related"]')) {
    send('related_click', { slug: seg(url.pathname, 1) })
    return
  }

  // 아티스트 페이지에서 글로
  if (toArticle && seg(here) === 'artists' && seg(here, 1)) {
    send('artist_to_article', { artist: seg(here, 1), slug: seg(url.pathname, 1) })
    return
  }

  // 첫 화면 카드 · 글
  if (here === '/' && a.closest('main')) {
    const type = to === 'articles' ? 'article' : to === 'picks' ? 'picks' : to === 'web' ? 'web' : to
    const id = seg(url.pathname, 1)
    if (type && id) send('home_card_click', { type, id })
  }
}

export function ClickTracker() {
  useEffect(() => {
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  return null
}
