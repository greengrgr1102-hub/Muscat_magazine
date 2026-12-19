// 인터뷰 답에 걸어 둔 Spotify·YouTube 링크를 찾아, 답 바로 아래에 플레이어로 보여 주기 위한 도우미.
// 관리자에서 따로 칸을 채울 필요 없이, 답 글에 곡·앨범·영상 링크만 걸면 돼요.

export type ListenItem =
  | { kind: 'spotify'; type: 'track' | 'album' | 'playlist'; id: string; embed: string }
  | { kind: 'youtube'; id: string }

const SPOTIFY = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([A-Za-z0-9]+)/
const YOUTUBE =
  /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:[^#]*&)?v=)([A-Za-z0-9_-]{11})/

export function listenFromUrl(url?: string | null): ListenItem | null {
  if (!url) return null
  const s = url.match(SPOTIFY)
  if (s) {
    const type = s[1] as 'track' | 'album' | 'playlist'
    return { kind: 'spotify', type, id: s[2], embed: `https://open.spotify.com/embed/${type}/${s[2]}` }
  }
  const y = url.match(YOUTUBE)
  if (y) return { kind: 'youtube', id: y[1] }
  return null
}

/** 리치텍스트(Lexical) 안의 링크에서 플레이어로 띄울 곡을 순서대로, 같은 곡은 한 번만 (최대 max개) */
export function listenFromRichText(data: unknown, max = 2): ListenItem[] {
  const out: ListenItem[] = []
  const seen = new Set<string>()
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object' || out.length >= max) return
    const n = node as { type?: string; url?: string; fields?: { url?: string }; children?: unknown[]; root?: unknown }
    if (n.root) walk(n.root)
    if (n.type === 'link' || n.type === 'autolink') {
      const item = listenFromUrl(n.fields?.url || n.url)
      if (item) {
        const key = item.kind === 'spotify' ? `s:${item.type}:${item.id}` : `y:${item.id}`
        if (!seen.has(key)) {
          seen.add(key)
          out.push(item)
        }
      }
    }
    for (const c of n.children || []) walk(c)
  }
  walk(data)
  return out
}
