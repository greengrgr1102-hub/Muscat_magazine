'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { setFlags } from '@/lib/memberFlags'
import { loadStudioStatus, type StudioStatus } from '../studio/apply/ApplyForm'

// My Room 「Artist Studio」 카드 — 신청은 /studio/apply 에서 (공식 SNS 인증)
export function MyStudio() {
  const [st, setSt] = useState<StudioStatus | null>(null)
  useEffect(() => {
    loadStudioStatus().then((j) => {
      if (!j) return
      setSt(j)
      setFlags({ studio: j.studio?.slug || null })
    })
  }, [])
  if (!st) return null
  const req = st.request

  return (
    <section className="wrap my-sec" id="studio">
      {st.studio ? (
        <div className="studio-invite my-studio">
          <p>
            <strong>{st.studio.name}</strong> 스튜디오가 열려 있어요. 소식을 올리고 팬레터에 답장할
            수 있어요.
          </p>
          <Link href="/studio" className="btn btn--filled">
            <span>Studio 열기</span>
          </Link>
        </div>
      ) : req?.status === 'pending' ? (
        <div className="studio-invite my-studio">
          <p>
            <strong>{req.artist}</strong> 스튜디오 인증을 기다리고 있어요 · 코드{' '}
            <code>{req.code}</code>
          </p>
          <Link href="/studio/apply" className="btn btn--outline">
            <span>인증 방법 보기</span>
          </Link>
        </div>
      ) : (
        <div className="studio-invite">
          <p className="label">Artist Studio</p>
          <h2 className="h-md studio-invite__h">아티스트이신가요?</h2>
          <p className="studio-invite__desc">
            {req?.status === 'rejected'
              ? `${req.artist} 스튜디오 신청이 승인되지 않았어요.${req.reason ? ` (${req.reason})` : ''} 다시 신청할 수 있어요.`
              : '머스캣의 내 아티스트 페이지를 직접 운영할 수 있어요. 아직 페이지가 없는 신인도 신청할 수 있어요.'}
          </p>
          <ul className="studio-invite__list">
            <li>공연 · 발매 · 근황 소식을 내 페이지에 바로 올려요</li>
            <li>팬이 보낸 팬레터를 받고 답장해요</li>
            <li>무료예요 · 공식 SNS로 본인 인증하면 열려요</li>
          </ul>
          <Link href="/studio/apply" className="btn btn--filled">
            <span>스튜디오 신청하기</span>
          </Link>
        </div>
      )}
    </section>
  )
}
