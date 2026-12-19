'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

// 에디터 본인 브라우저는 방문 통계에서 빼요.
// - 관리자로 로그인한 채 사이트를 열면 자동으로 표시돼요.
// - 아무 주소 뒤에 ?notrack=1 을 붙여 열어도 표시되고, ?notrack=0 이면 다시 세요.
// Vercel 방문 분석도 같은 표시(va-disable)를 보고 빼요.
const ME = 'mm_notrack'
export function isMe() {
  try {
    return localStorage.getItem(ME) === '1'
  } catch {
    return false
  }
}
function markMe(on: boolean) {
  try {
    if (on) {
      localStorage.setItem(ME, '1')
      localStorage.setItem('va-disable', 'true')
    } else {
      localStorage.removeItem(ME)
      localStorage.removeItem('va-disable')
    }
  } catch {
    /* 저장소를 못 쓰는 브라우저 */
  }
}

function isProd() {
  try {
    const h = window.location.hostname.toLowerCase()
    return h === 'www.muscat-mag.co' || h === 'muscat-mag.co'
  } catch {
    return false
  }
}

export function sendTrack(data: Record<string, unknown>) {
  if (isMe() || !isProd()) return
  try {
    const body = JSON.stringify(data)
    if (navigator.sendBeacon) navigator.sendBeacon('/track', new Blob([body], { type: 'application/json' }))
    else fetch('/track', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } })
  } catch {
    /* 통계는 실패해도 괜찮아요 */
  }
}

// 사람이 페이지에서 무언가 한 뒤에만 셉니다(스크롤·터치·클릭·키보드·마우스 움직임).
// 검색엔진처럼 열기만 하고 아무것도 안 하는 자동 방문은 여기서 걸러져요.
// 한 번 움직인 뒤 다른 페이지로 넘어가면 바로 셉니다.
let engaged = false
function whenEngaged(cb: () => void) {
  if (engaged) {
    cb()
    return () => {}
  }
  const evs = ['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown', 'mousemove'] as const
  const off = () => evs.forEach((e) => window.removeEventListener(e, on, true))
  function on() {
    engaged = true
    off()
    cb()
  }
  evs.forEach((e) => window.addEventListener(e, on, { capture: true, passive: true }))
  return off
}

// 사이트 전체: 페이지가 바뀔 때마다 1회. 방문자는 브라우저마다 하루 한 번만 셉니다.
export function PageTracker() {
  const path = usePathname()
  useEffect(() => {
    const flag = new URLSearchParams(window.location.search).get('notrack')
    if (flag === '1' || flag === '0') markMe(flag === '1')
    if (isMe() || !isProd()) return
    // 자동화된 브라우저(테스트·크롤링 도구)는 세지 않아요.
    if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return
    return whenEngaged(() => {
      // 방문자: 이 브라우저에서 오늘(한국 시간) 처음이면 한 번만 세요.
      let first = false
      try {
        const k = 'mm_day'
        const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
        if (localStorage.getItem(k) !== today) {
          localStorage.setItem(k, today)
          first = true
        }
      } catch {
        /* 저장소를 못 쓰는 브라우저 */
      }
      // 응답을 읽어서, 관리자 브라우저라고 하면 다음부터는 아예 보내지 않아요
      fetch('/track', {
        method: 'POST',
        body: JSON.stringify({ kind: 'page', first }),
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
      })
        .then((r) => (r.status === 200 ? r.json() : null))
        .then((j) => {
          if (j?.me) markMe(true)
        })
        .catch(() => {})
    })
  }, [path])
  return null
}

export function ViewTracker({ kind, id }: { kind: 'article' | 'pick'; id: number }) {
  useEffect(() => {
    sendTrack({ kind, id })
  }, [kind, id])
  return null
}
