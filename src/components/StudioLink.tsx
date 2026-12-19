'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useFlags } from '@/lib/memberFlags'

// 스튜디오 주인(아티스트)에게만 머리말에 「Studio」가 보여요
export function StudioLink() {
  const { studio } = useFlags()
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => setSignedIn(/(?:^|;\s*)mm_in=1/.test(document.cookie)), [])
  if (!studio || !signedIn) return null
  return (
    <Link href="/studio" className="header__link studio-link">
      Studio
    </Link>
  )
}
