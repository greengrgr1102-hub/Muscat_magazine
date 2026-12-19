'use client'
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'

// 목록에서 손잡이(⋮⋮)를 잡고 끌어 순서를 바꿔요. 마우스·터치 둘 다 돼요.
// - 목록(ol)의 바로 아래 칸(li) 순서가 곧 곡 순서여야 해요.
// - 끄는 동안 끌리는 칸은 손가락을 따라가고, 나머지 칸은 자리를 비켜 줘요.
// - 목록 위·아래 끝 가까이 가면 저절로 스크롤돼요.

type Drag = { from: number; over: number; dy: number; h: number }
type St = {
  from: number
  over: number
  y0: number
  lastY: number
  tops: number[]
  hs: number[]
  scroller: HTMLElement | null
  raf: number
}

function findScroller(el: HTMLElement | null): HTMLElement | null {
  let p = el?.parentElement ?? null
  while (p && p !== document.body) {
    const oy = getComputedStyle(p).overflowY
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p
    p = p.parentElement
  }
  return null
}

export function useDragSort(
  listRef: RefObject<HTMLElement | null>,
  onMove: (from: number, to: number) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const st = useRef<St | null>(null)
  const moveRef = useRef(onMove)
  moveRef.current = onMove

  const relY = (clientY: number) => clientY - (listRef.current?.getBoundingClientRect().top ?? 0)

  const update = () => {
    const s = st.current
    if (!s) return
    const dy = relY(s.lastY) - s.y0
    const center = s.tops[s.from] + s.hs[s.from] / 2 + dy
    let over = s.from
    for (let j = 0; j < s.from; j++) {
      if (center < s.tops[j] + s.hs[j] / 2) {
        over = j
        break
      }
    }
    if (over === s.from) {
      for (let j = s.tops.length - 1; j > s.from; j--) {
        if (center > s.tops[j] + s.hs[j] / 2) {
          over = j
          break
        }
      }
    }
    s.over = over
    setDrag({ from: s.from, over, dy, h: s.hs[s.from] })
  }

  // 위·아래 끝에서 저절로 스크롤
  const tick = () => {
    const s = st.current
    if (!s) return
    const top = s.scroller ? s.scroller.getBoundingClientRect().top : 0
    const bottom = s.scroller ? s.scroller.getBoundingClientRect().bottom : window.innerHeight
    const edge = 56
    let v = 0
    if (s.lastY < top + edge) v = -Math.ceil(((top + edge - s.lastY) / edge) * 14)
    else if (s.lastY > bottom - edge) v = Math.ceil(((s.lastY - (bottom - edge)) / edge) * 14)
    if (v) {
      if (s.scroller) s.scroller.scrollTop += v
      else window.scrollBy(0, v)
      update()
    }
    s.raf = requestAnimationFrame(tick)
  }

  const finish = (commit: boolean) => {
    const s = st.current
    if (!s) return
    cancelAnimationFrame(s.raf)
    st.current = null
    setDrag(null)
    document.body.classList.remove('is-sorting')
    if (commit && s.over !== s.from) moveRef.current(s.from, s.over)
  }

  useEffect(() => () => finish(false), []) // eslint-disable-line react-hooks/exhaustive-deps

  /** 손잡이에 붙이는 속성 */
  const handle = (i: number) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const list = listRef.current
      if (!list) return
      const rows = Array.from(list.children) as HTMLElement[]
      const lt = list.getBoundingClientRect().top
      const rects = rows.map((r) => r.getBoundingClientRect())
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      st.current = {
        from: i,
        over: i,
        y0: e.clientY - lt,
        lastY: e.clientY,
        tops: rects.map((r) => r.top - lt),
        hs: rects.map((r) => r.height),
        scroller: findScroller(list),
        raf: 0,
      }
      st.current.raf = requestAnimationFrame(tick)
      document.body.classList.add('is-sorting')
      setDrag({ from: i, over: i, dy: 0, h: rects[i]?.height ?? 0 })
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!st.current) return
      st.current.lastY = e.clientY
      update()
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      // 키보드: 손잡이에 초점을 두고 ↑↓로 한 칸씩
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        const n = listRef.current?.children.length ?? 0
        const to = i + (e.key === 'ArrowUp' ? -1 : 1)
        if (to >= 0 && to < n) moveRef.current(i, to)
      }
    },
  })

  /** 각 칸(li)에 붙이는 모양 */
  const rowStyle = (i: number): CSSProperties | undefined => {
    if (!drag) return undefined
    const { from, over, dy, h } = drag
    if (i === from)
      return {
        transform: `translateY(${dy}px)`,
        position: 'relative',
        zIndex: 2,
        transition: 'none',
      }
    let shift = 0
    if (from < over && i > from && i <= over) shift = -h
    else if (over < from && i >= over && i < from) shift = h
    return { transform: `translateY(${shift}px)`, transition: 'transform 0.15s ease' }
  }

  return { drag, handle, rowStyle }
}

/** 배열에서 from 자리의 것을 to 자리로 옮긴 새 배열 */
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  const a = [...arr]
  const [x] = a.splice(from, 1)
  a.splice(to, 0, x)
  return a
}
