import type { Metadata } from 'next'
import Link from 'next/link'
import { GoogleLoginForm } from '@/components/GoogleLoginForm'
import { currentMember, googleConfigured } from '@/lib/member'
import { MyHub } from './MyHub'

export const metadata: Metadata = { title: 'My Room', robots: { index: false } }
export const dynamic = 'force-dynamic'

const ERR: Record<string, string> = {
  off: '로그인 준비 중이에요. 조금만 기다려 주세요.',
  state: '로그인이 중간에 끊겼어요. 다시 한 번 눌러 주세요.',
  google: '구글에서 정보를 받지 못했어요. 다시 시도해 주세요.',
}

export default async function MyPage({
  searchParams,
}: {
  searchParams: Promise<{ login?: string }>
}) {
  const sp = await searchParams
  const member = await currentMember()
  if (member) return <MyHub member={member} />
  const ready = googleConfigured()
  return (
    <>
      <section className="page-title wrap">
        <p className="label">My Room</p>
        <h1 className="page-title__h">
          <span className="display-lg">My Room</span>
        </h1>
        <p className="muted page-title__desc">
          좋아요한 곡, 들은 곡, 취향 찾기 결과를 내 계정에 모아 두는 곳이에요. 로그인하면 폰이든
          컴퓨터든 어디서나 이어서 볼 수 있어요.
        </p>
      </section>
      <section className="wrap my-login">
        <div className="login-card">
          <h2 className="login-card__title">로그인</h2>
          <p className="login-card__sub">기록을 계정에 모아 두고 어느 기기에서든 이어 보세요.</p>
          {sp.login && ERR[sp.login] ? <p className="form-error">{ERR[sp.login]}</p> : null}
          {ready ? <GoogleLoginForm next="/my" /> : <p className="muted">로그인은 곧 열려요.</p>}
          <Link href="/studio/login" className="login-card__artist">
            <span>
              <strong>아티스트이신가요?</strong>
              <small>아티스트 로그인으로 내 페이지에 소식을 올리고 팬레터를 받아요</small>
            </span>
            <span aria-hidden="true">→</span>
          </Link>
          <ul className="login-card__notes">
            <li>로그인 없이도 듣기·검색·탐험·글은 전부 그대로 쓸 수 있어요.</li>
            <li>로그인 전에 담아 둔 좋아요한 곡은 로그인하면 계정으로 옮겨져요.</li>
            <li>
              이름·이메일·프로필 사진만 받아요. <Link href="/privacy">개인정보 처리방침</Link>
            </li>
          </ul>
        </div>
      </section>
    </>
  )
}
