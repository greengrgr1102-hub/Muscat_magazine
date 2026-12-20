'use client'
import { track } from '@vercel/analytics'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

// 첫 화면(홈)에서만 뜨는 작은 안내 카드.
// - X · 바깥 클릭 · Esc: 이번 방문(탭을 닫기 전)에는 다시 안 떠요 (sessionStorage)
// - 「일주일 동안 보지 않기」나 안내 버튼을 누르면: 7일 동안 안 떠요 (localStorage에 날짜)
// - 사이트 전체 언어 설정이 없어서, 브라우저 언어로 문구를 골라요.
const UNTIL = 'mm_onb_until'
const CLOSED = 'mm_onb_closed'
const WEEK = 7 * 24 * 3600 * 1000
type L = 'ko' | 'en' | 'ja' | 'tw'
type Go = { title: string; sub: string }
const COPY: Record<L, { text: string; picks: Go; articles: Go; close: string; week: string }> = {
  ko: {
    text: '머스캣은 에디터가 고른 음악을 추천하고, 아시아 인디 아티스트를 인터뷰하는 매거진이에요. 어디부터 볼까요?',
    picks: { title: '노래 듣기', sub: "Editor's Picks · 국내외 인디부터 메이저까지" },
    articles: { title: '인터뷰 읽기', sub: '아티스트가 직접 들려주는 이야기' },
    close: '닫기',
    week: '일주일 동안 보지 않기',
  },
  en: {
    text: 'Muscat recommends music our editors love and interviews Asian indie artists. Where would you like to start?',
    picks: { title: 'Listen to songs', sub: "Editor's Picks · indie to major, from everywhere" },
    articles: { title: 'Read interviews', sub: 'Artists, in their own words' },
    close: 'Close',
    week: "Don't show for a week",
  },
  ja: {
    text: 'Muscatは、エディターが選んだ音楽を紹介し、アジアのインディーアーティストにインタビューするマガジンです。どこから見てみますか？',
    picks: { title: '曲を聴く', sub: "Editor's Picks · 国内外のインディーからメジャーまで" },
    articles: { title: 'インタビューを読む', sub: 'アーティスト自身が語るストーリー' },
    close: '閉じる',
    week: '1週間表示しない',
  },
  tw: {
    text: 'Muscat 推薦編輯精選的音樂，也專訪亞洲獨立音樂人。想從哪裡開始看呢？',
    picks: { title: '聽歌', sub: "Editor's Picks · 各地的獨立到主流音樂" },
    articles: { title: '讀專訪', sub: '音樂人親口說的故事' },
    close: '關閉',
    week: '一週內不再顯示',
  },
}
const pick = (tag?: string | null): L | null => {
  const t = (tag || '').toLowerCase()
  if (!t) return null
  if (t.startsWith('ko')) return 'ko'
  if (t.startsWith('ja')) return 'ja'
  if (/^zh-(tw|hk|mo|hant)/.test(t)) return 'tw'
  if (t.startsWith('en')) return 'en'
  return null
}
function langNow(): L {
  const art = document.querySelector('main article[lang]')?.getAttribute('lang')
  if (pick(art)) return pick(art)!
  for (const l of navigator.languages || [navigator.language]) if (pick(l)) return pick(l)!
  return 'en'
}
const hidden = () => {
  try {
    if (sessionStorage.getItem(CLOSED) === '1') return true
    return Number(localStorage.getItem(UNTIL) || 0) > Date.now()
  } catch {
    return true // 저장소를 못 쓰면 매번 뜨지 않게 아예 안 띄워요
  }
}
const hideFor = (week: boolean) => {
  try {
    sessionStorage.setItem(CLOSED, '1')
    if (week) localStorage.setItem(UNTIL, String(Date.now() + WEEK))
  } catch {
    /* 저장소를 못 쓰는 브라우저 */
  }
}
const send = (action: string) => {
  try {
    track('onboarding_popup', { action })
  } catch {
    /* 분석 스크립트가 막힌 브라우저 */
  }
}

export function Onboarding() {
  const path = usePathname()
  const [lang, setLang] = useState<L | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (path !== '/' || hidden()) return
    const t = setTimeout(() => {
      if (hidden() || location.pathname !== '/') return
      setLang(langNow())
      send('shown')
    }, 1200)
    return () => {
      clearTimeout(t)
      setLang(null)
    }
  }, [path])

  useEffect(() => {
    if (!lang) return
    const outside = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) close()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', esc)
    }
  }, [lang])

  function close() {
    send('close')
    hideFor(false)
    setLang(null)
  }
  function week() {
    send('hide_week')
    hideFor(true)
    setLang(null)
  }
  if (!lang) return null
  const c = COPY[lang]
  const go = (action: string) => () => {
    send(action)
    hideFor(true)
    setLang(null)
  }
  return (
    <div ref={box} className="onb" role="dialog" aria-label="Muscat Magazine" lang={lang === 'tw' ? 'zh-Hant' : lang}>
      <button type="button" className="onb__x" aria-label={c.close} onClick={close}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <p className="onb__brand">
        Muscat <em>Magazine</em>
      </p>
      <p className="onb__text">{c.text}</p>
      <div className="onb__go">
        {(
          [
            ['picks', '/picks'],
            // 외국어 방문자는 그 언어로 번역된 글 목록으로 (없으면 목록 페이지가 영어판 → 전체 글로 보내요)
            ['articles', lang === 'ko' ? '/articles' : `/articles?lang=${lang === 'tw' ? 'zh-tw' : lang}`],
          ] as [ 'picks' | 'articles', string ][]
        ).map(([k, href]) => (
          <Link key={k} href={href} onClick={go(k)}>
            <span className="onb__go-text">
              <strong>{c[k].title}</strong>
              <span>{c[k].sub}</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        ))}
      </div>
      <button type="button" className="onb__week" onClick={week}>
        {c.week}
      </button>
    </div>
  )
}
