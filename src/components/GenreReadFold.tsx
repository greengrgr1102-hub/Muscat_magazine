'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

// 첫 장면만 보이다가 누르면 나머지가 펼쳐져요. 글은 처음부터 페이지에 들어 있어서 검색에도 잡혀요.
export function GenreReadFold({ label, minutes, children }: { label: string; minutes: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const rest = useRef<HTMLDivElement>(null)
  // Articles 목록에서 넘어오면(#read) 바로 펼쳐요
  useEffect(() => {
    if (window.location.hash === '#read') setOpen(true)
  }, [])
  return (
    <>
      {open ? null : (
        <button
          type="button"
          className="btn btn--outline gread__more"
          aria-expanded={false}
          onClick={() => {
            setOpen(true)
            requestAnimationFrame(() => rest.current?.focus({ preventScroll: true }))
          }}
        >
          <span>
            {label} <small>{minutes}</small>
          </span>
        </button>
      )}
      <div ref={rest} tabIndex={-1} className="gread__rest" hidden={!open}>
        {children}
      </div>
    </>
  )
}
