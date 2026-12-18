import 'server-only'
import type { Payload } from 'payload'
import { siteUrl } from './spotify'

// 관리자 「수익·통계」 탭 — 구글 애드센스 Management API(v2)에서 수익 숫자를 읽어 와요. 읽기 전용이에요.
// 필요한 환경 변수: ADSENSE_CLIENT_ID, ADSENSE_CLIENT_SECRET
// (없으면 사이트 구글 로그인용 GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET을 같이 써요.)

export const ADSENSE_SCOPES = 'https://www.googleapis.com/auth/adsense.readonly openid email'
const API = 'https://adsense.googleapis.com/v2'

// 애드센스 전용 키가 있으면 그 한 쌍을, 없으면 구글 로그인용 한 쌍을 써요 (섞어 쓰지 않아요).
const ownPair = () => Boolean(process.env.ADSENSE_CLIENT_ID?.trim())
const clientId = () =>
  ((ownPair() ? process.env.ADSENSE_CLIENT_ID : process.env.GOOGLE_CLIENT_ID) || '').trim()
const clientSecret = () =>
  ((ownPair() ? process.env.ADSENSE_CLIENT_SECRET : process.env.GOOGLE_CLIENT_SECRET) || '').trim()

export const adsenseConfigured = () => Boolean(clientId() && clientSecret())
export const adsenseRedirect = () => `${siteUrl()}/adsense/callback`

export function adsenseAuthUrl(state: string) {
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  u.search = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: adsenseRedirect(),
    response_type: 'code',
    scope: ADSENSE_SCOPES,
    state,
    // 오래 쓰는 연결 토큰(refresh token)을 받으려면 둘 다 필요해요.
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
  }).toString()
  return u.toString()
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId(), client_secret: clientSecret(), ...body }),
    cache: 'no-store',
  })
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string
    refresh_token?: string
    error?: string
    error_description?: string
  }
  if (!res.ok || !data.access_token) {
    // 비밀값은 찍지 않고 구글이 돌려준 오류 이름만 남겨요
    console.error('[adsense] token', res.status, data.error, data.error_description)
    throw new AdsenseError(data.error === 'invalid_grant' ? 'expired' : 'token')
  }
  return data
}

export class AdsenseError extends Error {
  constructor(public kind: 'expired' | 'token' | 'noAccount' | 'api' | 'forbidden') {
    super(kind)
  }
}

/** 구글이 돌려준 code로 연결 토큰·이메일·애드센스 계정을 받아요 */
export async function adsenseConnect(code: string) {
  const tok = await tokenRequest({ code, redirect_uri: adsenseRedirect(), grant_type: 'authorization_code' })
  if (!tok.refresh_token) throw new AdsenseError('token')
  const access = tok.access_token!
  const me = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${access}` },
    cache: 'no-store',
  })
  const email = me.ok ? ((await me.json()) as { email?: string }).email || null : null
  const account = await firstAccount(access)
  return { refreshToken: tok.refresh_token, email, account }
}

async function api<T>(access: string, path: string): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    headers: { Authorization: `Bearer ${access}` },
    cache: 'no-store',
  })
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { error?: { status?: string; message?: string } }
    console.error('[adsense] api', res.status, e.error?.status, e.error?.message)
    throw new AdsenseError(res.status === 403 ? 'forbidden' : res.status === 401 ? 'expired' : 'api')
  }
  return (await res.json()) as T
}

async function firstAccount(access: string) {
  const r = await api<{ accounts?: { name: string; displayName?: string }[] }>(access, 'accounts')
  const acc = r.accounts?.[0]
  if (!acc) throw new AdsenseError('noAccount')
  return acc.name
}

type ReportResult = {
  headers?: { name: string; type: string; currencyCode?: string }[]
  rows?: { cells: { value?: string }[] }[]
  totals?: { cells: { value?: string }[] }
}

type Range = 'TODAY' | 'YESTERDAY' | 'MONTH_TO_DATE' | 'LAST_30_DAYS'
const METRICS = ['ESTIMATED_EARNINGS', 'PAGE_VIEWS', 'PAGE_VIEWS_RPM', 'IMPRESSIONS', 'CLICKS'] as const

function reportPath(account: string, opts: { range: Range; metrics: readonly string[]; dimensions?: string[]; orderBy?: string; limit?: number }) {
  const q = new URLSearchParams({ dateRange: opts.range, reportingTimeZone: 'ACCOUNT_TIME_ZONE' })
  opts.metrics.forEach((m) => q.append('metrics', m))
  opts.dimensions?.forEach((d) => q.append('dimensions', d))
  if (opts.orderBy) q.append('orderBy', opts.orderBy)
  if (opts.limit) q.set('limit', String(opts.limit))
  return `${account}/reports:generate?${q}`
}

export type Totals = { earnings: number; pageViews: number; rpm: number; impressions: number; clicks: number }
export type RevenueData = {
  currency: string
  today: Totals
  yesterday: Totals
  month: Totals
  daily: { day: string; earnings: number }[]
  pages: { path: string; earnings: number; pageViews: number }[]
}

function totalsOf(r: ReportResult): Totals {
  const cells = r.totals?.cells || []
  const idx = (name: string) => (r.headers || []).findIndex((h) => h.name === name)
  const n = (name: string) => Number(cells[idx(name)]?.value || 0) || 0
  return {
    earnings: n('ESTIMATED_EARNINGS'),
    pageViews: n('PAGE_VIEWS'),
    rpm: n('PAGE_VIEWS_RPM'),
    impressions: n('IMPRESSIONS'),
    clicks: n('CLICKS'),
  }
}

/** 수익·통계 탭에 필요한 숫자를 한 번에 가져와요. 연결이 없으면 null. */
export async function loadRevenue(payload: Payload): Promise<RevenueData | null> {
  const cfg = await payload.findGlobal({ slug: 'adsense-connection', overrideAccess: true })
  if (!cfg.refreshToken) return null
  let account = cfg.account || ''
  const { access_token } = await tokenRequest({ refresh_token: cfg.refreshToken, grant_type: 'refresh_token' }).catch(
    async (err) => {
      // 구글에서 연결을 끊었거나 만료됐으면 저장된 토큰을 지워 다시 연결하게 해요.
      if (err instanceof AdsenseError && err.kind === 'expired') {
        await payload.updateGlobal({
          slug: 'adsense-connection',
          overrideAccess: true,
          data: { refreshToken: null },
        })
      }
      throw err
    },
  )
  const access = access_token!
  if (!account) {
    account = await firstAccount(access)
    await payload.updateGlobal({ slug: 'adsense-connection', overrideAccess: true, data: { account } })
  }

  const [today, yesterday, month, daily, pages] = await Promise.all([
    api<ReportResult>(access, reportPath(account, { range: 'TODAY', metrics: METRICS })),
    api<ReportResult>(access, reportPath(account, { range: 'YESTERDAY', metrics: METRICS })),
    api<ReportResult>(access, reportPath(account, { range: 'MONTH_TO_DATE', metrics: METRICS })),
    api<ReportResult>(
      access,
      reportPath(account, { range: 'LAST_30_DAYS', metrics: ['ESTIMATED_EARNINGS'], dimensions: ['DATE'], orderBy: '+DATE' }),
    ),
    api<ReportResult>(
      access,
      reportPath(account, {
        range: 'LAST_30_DAYS',
        metrics: ['ESTIMATED_EARNINGS', 'PAGE_VIEWS'],
        dimensions: ['PAGE_URL'],
        orderBy: '-ESTIMATED_EARNINGS',
        limit: 200,
      }),
    ),
  ])

  const currency = month.headers?.find((h) => h.currencyCode)?.currencyCode || 'KRW'
  const byPath = new Map<string, { earnings: number; pageViews: number }>()
  for (const row of pages.rows || []) {
    const raw = row.cells[0]?.value || ''
    let path = raw
    try {
      path = decodeURIComponent(new URL(raw).pathname).replace(/\/$/, '') || '/'
    } catch {}
    const prev = byPath.get(path) || { earnings: 0, pageViews: 0 }
    prev.earnings += Number(row.cells[1]?.value || 0) || 0
    prev.pageViews += Number(row.cells[2]?.value || 0) || 0
    byPath.set(path, prev)
  }

  return {
    currency,
    today: totalsOf(today),
    yesterday: totalsOf(yesterday),
    month: totalsOf(month),
    daily: (daily.rows || []).map((r) => ({ day: r.cells[0]?.value || '', earnings: Number(r.cells[1]?.value || 0) || 0 })),
    pages: [...byPath.entries()]
      .map(([path, v]) => ({ path, ...v }))
      .sort((a, b) => b.earnings - a.earnings),
  }
}
