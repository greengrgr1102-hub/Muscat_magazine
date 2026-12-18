import Link from 'next/link'

// 관리자 왼쪽 메뉴 맨 아래 「수익·통계」 링크
export function RevenueNavLink() {
  return (
    <Link href="/admin/revenue" className="nav__link" prefetch={false} style={{ marginTop: 12 }}>
      <span className="nav__link-label">수익·통계</span>
    </Link>
  )
}
