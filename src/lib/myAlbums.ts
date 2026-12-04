'use client'
import { useSyncExternalStore } from 'react'

// 방문자가 하트를 누른 앨범 — 로그인 없이 그 브라우저에 저장돼요 (좋아요한 곡과 같은 방식).
// 앨범은 커버 키(24자)로 알아보고, 같은 앨범이 키가 여러 개일 수 있어서 키 묶음(keys)으로 다뤄요.
const KEY = 'mm_album_likes_v1'
const EMPTY: string[] = []
let keys: string[] = EMPTY
let loaded = false
const listeners = new Set<() => void>()

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || '[]')
    if (Array.isArray(raw)) keys = raw.filter((k) => typeof k === 'string')
  } catch {
    /* 저장소를 못 쓰는 브라우저 */
  }
}

function save(next: string[]) {
  keys = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* 저장 실패는 조용히 넘어가요 */
  }
  listeners.forEach((l) => l())
}

export const myAlbums = {
  /** 좋아요한 앨범 키 (최근에 누른 것이 앞) */
  list(): string[] {
    load()
    return keys
  },
  has(ks: string[]): boolean {
    load()
    return ks.some((k) => keys.includes(k))
  },
  /** 모두 지우기 */
  clear() {
    load()
    save([])
  },
  /** 지운 것 되돌리기 */
  restore(prev: string[]) {
    load()
    save(prev)
  },
  /** 켜고 끄기. counted = 서버에 숫자를 올리고 내릴 때 쓸 키 */
  toggle(ks: string[]): { on: boolean; counted: string } {
    load()
    const hit = ks.find((k) => keys.includes(k))
    if (hit) {
      save(keys.filter((k) => !ks.includes(k)))
      return { on: false, counted: hit }
    }
    save([ks[0], ...keys])
    return { on: true, counted: ks[0] }
  },
}

export function useMyAlbumKeys(): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => {
      load()
      return keys
    },
    () => EMPTY,
  )
}
