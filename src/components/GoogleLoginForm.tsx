import { IDLE_HOURS, KEEP_DAYS } from '@/lib/member'

// 「Google로 계속하기」 로그인 폼 — My Room과 아티스트 로그인이 같이 써요
export function GoogleLoginForm({
  next,
  label = 'Google로 계속하기',
}: {
  next: string
  label?: string
}) {
  return (
    <form action="/auth/google" method="get" className="login-card__form">
      <input type="hidden" name="next" value={next} />
      <button type="submit" className="login-card__google">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path
            fill="#FFC107"
            d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z"
          />
          <path
            fill="#FF3D00"
            d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
          />
          <path
            fill="#4CAF50"
            d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
          />
          <path
            fill="#1976D2"
            d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.5z"
          />
        </svg>
        <span>{label}</span>
      </button>
      <label className="login-keep">
        <span className="login-keep__text">
          <span>로그인 상태 유지</span>
          <small>
            켜면 {KEEP_DAYS}일 동안 로그인돼 있어요. 끄면 브라우저를 닫거나 {IDLE_HOURS}시간 동안
            쓰지 않을 때 로그아웃돼요.
          </small>
        </span>
        <input type="checkbox" name="keep" value="1" className="login-keep__switch" role="switch" />
      </label>
    </form>
  )
}
