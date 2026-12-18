import type { AdminViewServerProps } from 'payload'
import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import { AdsenseError, adsenseConfigured, adsenseRedirect, loadRevenue, type RevenueData } from '../../lib/adsenseReport'
import { dailySeries, kstDay, totalFor } from '../../lib/stats'

// 관리자 「수익·통계」 탭 (/admin/revenue) — 애드센스 수익과 사이트 방문 숫자를 한 화면에서 봐요.
// 글 관리는 원래 관리자 화면 그대로 두고, 이 탭은 숫자 보기만 해요.

const GREEN = '#00bf63'
const box: React.CSSProperties = {
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 6,
  padding: '16px 18px',
  background: 'var(--theme-elevation-0)',
}
const label: React.CSSProperties = { fontSize: 12, color: 'var(--theme-elevation-500)', margin: 0 }
const big: React.CSSProperties = { fontSize: 28, fontWeight: 600, margin: '4px 0 0', lineHeight: 1.1 }
const small: React.CSSProperties = { fontSize: 12, color: 'var(--theme-elevation-500)', margin: '4px 0 0' }
const grid = (min: number): React.CSSProperties => ({
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`,
  gap: 12,
})

const MSG: Record<string, string> = {
  config: '구글 앱 정보(Client ID·Secret)가 Vercel에 아직 없어요. 아래 연결 방법 1~3단계를 확인해 주세요.',
  denied: '구글 연결이 취소됐어요. 다시 시도해 주세요.',
  token:
    '구글 연결에 실패했어요. Google Cloud의 승인된 리디렉션 URI가 아래 주소와 똑같은지 확인하고, 다시 연결해 주세요.',
  expired: '구글 연결이 만료됐어요. 다시 연결해 주세요.',
  noAccount: '이 구글 계정에는 애드센스 계정이 없어요. 애드센스를 신청한 계정으로 연결해 주세요.',
  forbidden:
    '애드센스 API를 쓸 수 없어요. Google Cloud에서 「AdSense Management API」를 켰는지, 애드센스를 신청한 계정으로 연결했는지 확인해 주세요.',
  api: '애드센스에서 숫자를 받아오지 못했어요. 잠시 후 새로고침해 주세요.',
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2 style={{ fontSize: 18, margin: '0 0 12px' }}>
      <span
        style={{ display: 'inline-block', width: 4, height: 16, background: GREEN, marginRight: 8, verticalAlign: -2 }}
      />
      {children}
    </h2>
  )
}

function Card({ title, value, note }: { title: string; value: string; note?: string }) {
  return (
    <div style={box}>
      <p style={label}>{title}</p>
      <p style={big}>{value}</p>
      {note ? <p style={small}>{note}</p> : null}
    </div>
  )
}

export async function RevenueView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, locale, visibleEntities } = initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Frevenue')
  const payload = req.payload
  const sp = (searchParams || {}) as Record<string, string | string[] | undefined>
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]) as string | undefined

  // ---- 사이트 자체 방문 기록 (애드센스와 상관없이 늘 보여요) ----
  const dayOfMonth = Number(kstDay().slice(8))
  let visitors = { today: 0, month: 0, monthPages: 0 }
  try {
    const [people, pages] = await Promise.all([
      dailySeries(payload, 'visitors', dayOfMonth),
      dailySeries(payload, 'site', dayOfMonth),
    ])
    const sum = (xs: { count: number }[]) => xs.reduce((a, b) => a + b.count, 0)
    visitors = { today: people.at(-1)?.count || 0, month: sum(people), monthPages: sum(pages) }
  } catch {}

  // ---- 애드센스 ----
  const cfg = await payload.findGlobal({ slug: 'adsense-connection', overrideAccess: true })
  const configured = adsenseConfigured()
  let data: RevenueData | null = null
  let problem = one('e') ? MSG[one('e')!] || MSG.api : null
  if (configured && cfg.refreshToken) {
    try {
      data = await loadRevenue(payload)
    } catch (err) {
      problem = MSG[err instanceof AdsenseError ? err.kind : 'api']
    }
  }
  const connected = Boolean(data) || Boolean(cfg.refreshToken && !problem)

  // 글별 수익: 주소(/articles/슬러그)를 글 제목으로 바꿔요.
  let pageRows: { title: string; href: string | null; earnings: number; pageViews: number; siteViews: number | null }[] = []
  if (data?.pages.length) {
    const slugs = data.pages.map((p) => p.path.match(/^\/articles\/(.+)$/)?.[1]).filter(Boolean) as string[]
    const found = slugs.length
      ? await payload.find({
          collection: 'articles',
          where: { slug: { in: slugs } },
          limit: slugs.length,
          depth: 0,
          draft: true,
          overrideAccess: true,
        })
      : { docs: [] }
    const bySlug = new Map(
      found.docs.map((d) => {
        const a = d as unknown as { id: number; slug?: string; title?: string }
        return [a.slug || '', a]
      }),
    )
    const since30 = kstDay(new Date(Date.now() - 29 * 86400_000))
    pageRows = await Promise.all(
      data.pages.slice(0, 20).map(async (p) => {
        const slug = p.path.match(/^\/articles\/(.+)$/)?.[1]
        const a = slug ? bySlug.get(slug) : undefined
        return {
          title: a?.title || (p.path === '/' ? '홈' : p.path),
          href: a ? `/admin/collections/articles/${a.id}` : null,
          earnings: p.earnings,
          pageViews: p.pageViews,
          siteViews: a ? await totalFor(payload, `article:${a.id}`, since30).catch(() => null) : null,
        }
      }),
    )
  }

  const money = (n: number) =>
    new Intl.NumberFormat('ko-KR', {
      style: 'currency',
      currency: data?.currency || 'KRW',
      maximumFractionDigits: (data?.currency || 'KRW') === 'KRW' ? 0 : 2,
    }).format(n)
  const num = (n: number) => n.toLocaleString('ko-KR')
  const maxDay = Math.max(0.0001, ...(data?.daily || []).map((d) => d.earnings))

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user || undefined}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <div style={{ padding: '24px 0 64px', display: 'flex', flexDirection: 'column', gap: 32 }}>
          <div>
            <h1 style={{ fontSize: 28, margin: '0 0 6px' }}>수익·통계</h1>
            <p style={small}>
              애드센스 수익과 사이트 방문 숫자를 모아 봐요. 애드센스 숫자는 구글이 몇 시간씩 늦게 반영해요.
            </p>
            {one('ok') ? <p style={{ color: '#008a47', marginTop: 12 }}>애드센스 계정이 연결됐어요.</p> : null}
            {one('off') ? <p style={{ marginTop: 12 }}>애드센스 연결을 끊었어요.</p> : null}
            {problem ? <p style={{ color: 'var(--theme-error-500)', marginTop: 12 }}>{problem}</p> : null}
          </div>

          {/* 애드센스 수익 */}
          <section>
            <Heading>애드센스 수익</Heading>
            {data ? (
              <>
                <div style={grid(170)}>
                  <Card title="오늘 수익" value={money(data.today.earnings)} note={`페이지 보기 ${num(data.today.pageViews)}회`} />
                  <Card
                    title="어제 수익"
                    value={money(data.yesterday.earnings)}
                    note={`페이지 RPM ${money(data.yesterday.rpm)}`}
                  />
                  <Card
                    title="이번 달 수익"
                    value={money(data.month.earnings)}
                    note={`클릭 ${num(data.month.clicks)}회 · 노출 ${num(data.month.impressions)}회`}
                  />
                  <Card
                    title="이번 달 페이지 RPM"
                    value={money(data.month.rpm)}
                    note={`광고가 붙은 페이지 보기 ${num(data.month.pageViews)}회 기준 (1,000회당 수익)`}
                  />
                </div>
                <div style={{ ...box, marginTop: 12 }}>
                  <p style={label}>최근 30일 일별 수익</p>
                  {data.daily.length ? (
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 96, marginTop: 10 }}>
                      {data.daily.map((d, i) => (
                        <div key={d.day} title={`${d.day} · ${money(d.earnings)}`} style={{ flex: 1, textAlign: 'center' }}>
                          <div
                            style={{
                              height: Math.max(2, Math.round((d.earnings / maxDay) * 72)),
                              background: i === data!.daily.length - 1 ? GREEN : 'var(--theme-elevation-300)',
                              borderRadius: 2,
                            }}
                          />
                          <div style={{ fontSize: 10, color: 'var(--theme-elevation-500)', marginTop: 4 }}>
                            {i % 5 === 0 || i === data!.daily.length - 1 ? d.day.slice(8) : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ ...small, marginTop: 10 }}>아직 수익 기록이 없어요.</p>
                  )}
                </div>
              </>
            ) : (
              <div style={box}>
                <p style={{ margin: 0 }}>
                  {!configured
                    ? '아직 애드센스와 연결되지 않았어요. 아래 연결 방법을 마치면 여기에 수익이 보여요.'
                    : connected
                      ? '애드센스 숫자를 불러오지 못했어요.'
                      : '구글 앱 정보는 들어가 있어요. 애드센스를 신청한 구글 계정으로 연결해 주세요.'}
                </p>
                <p style={small}>애드센스 승인 전에는 연결해도 숫자가 모두 0으로 보여요.</p>
              </div>
            )}
          </section>

          {/* 글별 수익 */}
          {data ? (
            <section>
              <Heading>글별 수익 (최근 30일)</Heading>
              <div style={box}>
                {pageRows.length ? (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                    <thead>
                      <tr style={{ textAlign: 'left', color: 'var(--theme-elevation-500)', fontSize: 12 }}>
                        <th style={{ padding: '4px 0', fontWeight: 400 }}>페이지</th>
                        <th style={{ padding: '4px 8px', fontWeight: 400, textAlign: 'right' }}>수익</th>
                        <th style={{ padding: '4px 8px', fontWeight: 400, textAlign: 'right' }}>광고 페이지 보기</th>
                        <th style={{ padding: '4px 0', fontWeight: 400, textAlign: 'right' }}>사이트 조회수</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((r) => (
                        <tr key={r.title} style={{ borderTop: '1px solid var(--theme-elevation-100)' }}>
                          <td style={{ padding: '8px 0', maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {r.href ? (
                              <a href={r.href} style={{ color: 'inherit', textDecoration: 'none' }}>
                                {r.title}
                              </a>
                            ) : (
                              <span style={{ color: 'var(--theme-elevation-600)' }}>{r.title}</span>
                            )}
                          </td>
                          <td style={{ padding: '8px', textAlign: 'right' }}>{money(r.earnings)}</td>
                          <td style={{ padding: '8px', textAlign: 'right' }}>{num(r.pageViews)}</td>
                          <td style={{ padding: '8px 0', textAlign: 'right' }}>{r.siteViews === null ? '—' : num(r.siteViews)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p style={{ ...small, margin: 0 }}>아직 기록이 없어요.</p>
                )}
              </div>
            </section>
          ) : null}

          {/* 사이트 방문 */}
          <section>
            <Heading>사이트 방문</Heading>
            <div style={grid(170)}>
              <Card title="오늘 방문자" value={num(visitors.today)} />
              <Card title="이번 달 방문자" value={num(visitors.month)} note={`페이지 보기 ${num(visitors.monthPages)}회`} />
            </div>
            <p style={{ ...small, marginTop: 8 }}>사이트가 직접 센 숫자예요. 자세한 방문 통계는 관리자 첫 화면에 있어요.</p>
          </section>

          {/* 연결 */}
          <section>
            <Heading>애드센스 연결</Heading>
            <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {cfg.refreshToken ? (
                <>
                  <p style={{ margin: 0 }}>
                    연결된 구글 계정: <strong>{cfg.connectedAs || '연결됨'}</strong>
                    {cfg.account ? <span style={{ color: 'var(--theme-elevation-500)' }}> · {cfg.account.replace('accounts/', '')}</span> : null}
                  </p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <a className="btn btn--style-secondary btn--size-small" href="/adsense/login" style={{ margin: 0 }}>
                      다시 연결
                    </a>
                    <form action="/adsense/disconnect" method="post" style={{ margin: 0 }}>
                      <button type="submit" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }}>
                        연결 끊기
                      </button>
                    </form>
                  </div>
                </>
              ) : configured ? (
                <div>
                  <a className="btn btn--style-primary btn--size-medium" href="/adsense/login" style={{ margin: 0 }}>
                    구글 계정으로 애드센스 연결
                  </a>
                </div>
              ) : (
                <p style={{ margin: 0 }}>Vercel에 구글 앱 정보가 들어가면 여기에 연결 버튼이 생겨요.</p>
              )}
              <p style={small}>
                Google Cloud의 「승인된 리디렉션 URI」에 넣을 주소: <code>{adsenseRedirect()}</code>
              </p>
            </div>
          </section>
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}
