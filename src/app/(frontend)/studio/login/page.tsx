import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { GoogleLoginForm } from '@/components/GoogleLoginForm'
import { googleConfigured } from '@/lib/member'
import { currentStudio } from '@/lib/studio'

export const metadata: Metadata = { title: 'Artist Studio 로그인', robots: { index: false } }
export const dynamic = 'force-dynamic'

// 아티스트 로그인 — 로그인 자체는 일반 회원과 같은 구글 로그인이에요.
// 로그인한 뒤 스튜디오가 열려 있으면 Studio로, 아니면 신청(공식 SNS 인증)으로 가요.
// 아무나 눌러도 에디터 승인 전에는 열리는 게 없어요.
export default async function StudioLoginPage() {
  const { member, artist } = await currentStudio()
  if (member) redirect(artist ? '/studio' : '/studio/apply')
  return (
    <>
      <section className="page-title wrap">
        <p className="label">Artist Studio</p>
        <h1 className="page-title__h">
          <span className="display-lg">Artist Studio</span>
        </h1>
        <p className="muted page-title__desc">
          아티스트를 위한 곳이에요. 머스캣의 내 아티스트 페이지에 직접 소식을 올리고, 팬이 보낸 팬레터를 받고
          답장할 수 있어요. 아직 페이지가 없는 신인도 신청할 수 있어요.
        </p>
      </section>
      <section className="wrap my-login">
        <div className="login-card">
          <h2 className="login-card__title">아티스트 로그인</h2>
          <p className="login-card__sub">처음이면 로그인한 뒤 바로 스튜디오 신청으로 이어져요.</p>
          {googleConfigured() ? (
            <GoogleLoginForm next="/studio" />
          ) : (
            <p className="muted">로그인은 곧 열려요.</p>
          )}
          <ol className="studio-steps">
            <li>
              <strong>구글로 로그인</strong>
              <span>팬 계정과 같은 로그인이에요. 이미 회원이면 그 계정 그대로 써요.</span>
            </li>
            <li>
              <strong>내 아티스트 페이지 고르기 · 공식 SNS 적기</strong>
              <span>페이지가 없으면 활동 이름을 적어 주세요 — 승인할 때 새로 만들어 드려요</span>
            </li>
            <li>
              <strong>공식 SNS로 인증 코드 DM 보내기</strong>
              <span>신청하면 나오는 코드를 공식 계정에서 머스캣 인스타그램으로 보내 주세요</span>
            </li>
            <li>
              <strong>에디터 확인 → 스튜디오 열림</strong>
              <span>머리말에 Studio가 생겨요</span>
            </li>
          </ol>
          <ul className="login-card__notes">
            <li>스튜디오는 무료예요. 에디터가 공식 계정인지 확인한 뒤에만 열려요.</li>
            <li>
              팬이라면 <Link href="/my">일반 로그인</Link>으로 충분해요.
            </li>
          </ul>
        </div>
      </section>
    </>
  )
}
