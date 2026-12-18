import type { GlobalConfig } from 'payload'

// 구글 애드센스 연결 정보 (관리자 화면 「수익·통계」 탭에서 연결해요).
// 연결 토큰이 들어 있어서 API로는 아무도 읽거나 고칠 수 없고, 서버 코드에서만 씁니다.
export const AdsenseConnection: GlobalConfig = {
  slug: 'adsense-connection',
  admin: { hidden: true },
  access: { read: () => false, update: () => false },
  fields: [
    { name: 'refreshToken', type: 'text' },
    // 연결한 구글 계정 이메일 (화면 표시용)
    { name: 'connectedAs', type: 'text' },
    // 애드센스 계정 이름 (accounts/pub-…)
    { name: 'account', type: 'text' },
    { name: 'connectedAt', type: 'date' },
  ],
}
