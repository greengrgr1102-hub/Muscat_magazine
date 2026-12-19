'use client'
import { useSyncExternalStore } from 'react'

// 로그인한 회원의 작은 표시 — 스튜디오 주인인지(머리말 Studio), 새 팬레터 답장이 있는지(초록 점)
// RoomSync가 /me를 읽을 때 채우고, 브라우저에 잠깐 기억해 둬요.
export type Flags = { studio: string | null; reply: number }
const KEY = 'mm_flags'
const NONE: Flags = { studio: null, reply: 0 }
let cur: Flags | null = null
let raw: string | null = null
const listeners = new Set<() => void>()

function read(): Flags {
  if (typeof window === 'undefined') return NONE
  try {
    const r = window.localStorage.getItem(KEY)
    if (cur && r === raw) return cur
    raw = r
    cur = r ? { ...NONE, ...(JSON.parse(r) as Flags) } : NONE
  } catch {
    cur = NONE
  }
  return cur
}

export function setFlags(f: Partial<Flags> | null) {
  const next = f ? { ...read(), ...f } : NONE
  try {
    if (f) window.localStorage.setItem(KEY, JSON.stringify(next))
    else window.localStorage.removeItem(KEY)
  } catch {
    /* 무시 */
  }
  cur = null
  listeners.forEach((l) => l())
}

export function useFlags(): Flags {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    read,
    () => NONE,
  )
}
