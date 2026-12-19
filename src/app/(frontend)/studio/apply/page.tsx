import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentStudio } from '@/lib/studio'
import { ApplyForm } from './ApplyForm'

export const metadata: Metadata = { title: '스튜디오 신청', robots: { index: false } }
export const dynamic = 'force-dynamic'

// 스튜디오 신청 — 내 아티스트 페이지 고르기 + 공식 SNS 인증 코드
export default async function StudioApplyPage() {
  const { member, artist } = await currentStudio()
  if (!member) redirect('/studio/login')
  if (artist) redirect('/studio')
  return (
    <>
      <section className="page-title wrap">
        <p className="label">Artist Studio</p>
        <h1 className="page-title__h">
          <span className="display-lg">스튜디오 신청</span>
        </h1>
        <p className="muted page-title__desc">
          내 아티스트 페이지를 고르고 공식 SNS를 적어 주세요. 공식 계정으로 인증 코드를 보내 주시면 에디터가
          확인하고 스튜디오를 열어 드려요.
        </p>
      </section>
      <section className="wrap studio-body">
        <ApplyForm />
      </section>
    </>
  )
}
