// 검색엔진·애드센스 심사에 내보낼 페이지 고르기
// 직접 쓴 글이 없는 페이지(코멘트 없는 곡, 소개 글·인터뷰 없는 아티스트)는
// 사이트에서는 그대로 보이지만 검색에는 올리지 않아요(noindex + 사이트맵 제외).
// 코멘트나 소개 글을 쓰면 그 페이지는 자동으로 다시 검색 대상이 돼요.

const hasText = (v: unknown): boolean => {
  if (typeof v === 'string') return v.trim().length > 0
  if (Array.isArray(v)) return v.some(hasText)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (typeof o.text === 'string' && o.text.trim()) return true
    return hasText(o.root ?? o.children)
  }
  return false
}

export const pickHasWriting = (p: { comment?: unknown } | null | undefined) => hasText(p?.comment)

export const artistHasWriting = (a: { note?: unknown; noteHeadline?: unknown } | null | undefined) =>
  hasText(a?.noteHeadline) || hasText(a?.note)

// 검색에서 빼는 페이지의 robots 메타 — 링크는 따라가게(follow) 둬요.
export const NOINDEX = { index: false, follow: true } as const
