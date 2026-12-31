import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'
import config from '@payload-config'
import { siteUrl } from '@/lib/spotify'
import { liveWhere } from '@/lib/live'
import { SERIES } from '@/lib/series'
import { READ_LANGS, genreReadHref, genreReadSlugs, getGenreRead } from '@/lib/genreReads'
import { genreReadAlternates } from '@/lib/genreReadMeta'
import { artistHasWriting, pickHasWriting } from '@/lib/indexable'

const HREFLANG: Record<string, string> = { ko: 'ko', ja: 'ja', en: 'en', 'zh-tw': 'zh-TW' }

export const revalidate = 3600

// 검색엔진에 알려 줄 공개 페이지 목록. 발행된 글만 들어가요.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const payload = await getPayload({ config: await config })
  const [articles, artists, genres, picks, playlists, releases] = await Promise.all([
    payload.find({
      collection: 'articles',
      where: liveWhere(),
      limit: 2000,
      depth: 0,
      select: { slug: true, updatedAt: true, lang: true, translationOf: true, artists: true },
    }),
    payload.find({
      collection: 'artists',
      limit: 2000,
      depth: 0,
      select: { slug: true, updatedAt: true, note: true, noteHeadline: true },
    }),
    payload.find({
      collection: 'genres',
      limit: 500,
      depth: 0,
      select: { slug: true, updatedAt: true },
    }),
    payload.find({ collection: 'picks', limit: 5000, depth: 0, select: { updatedAt: true, comment: true } }),
    payload.find({
      collection: 'playlists',
      limit: 200,
      depth: 0,
      select: { slug: true, updatedAt: true },
    }),
    // 아티스트가 스튜디오에 올린 발매 (공개된 것만)
    payload.find({
      collection: 'releases',
      where: { and: [{ status: { equals: 'published' } }, { hidden: { not_equals: true } }] },
      limit: 2000,
      depth: 0,
      overrideAccess: true,
      select: { artist: true, updatedAt: true },
    }),
  ])
  const enc = (s?: string | null) => encodeURIComponent(s || '')
  // 직접 쓴 글이 있는 페이지만 검색엔진에 알려요 (곡: 에디터 코멘트, 아티스트: 소개 글이나 연결된 글)
  const writtenArtists = new Set<number>()
  for (const d of articles.docs)
    for (const x of (d.artists as unknown[] | null | undefined) || [])
      writtenArtists.add(Number(x && typeof x === 'object' ? (x as { id: unknown }).id : x))
  const artistDocs = artists.docs.filter((d) => artistHasWriting(d) || writtenArtists.has(Number(d.id)))
  const pickDocs = picks.docs.filter((d) => pickHasWriting(d))
  const artistSlug = new Map(artists.docs.map((a) => [a.id, a.slug]))
  // 번역 글은 원문이 공개된 뒤에만 (예약 중인 원문의 번역은 빼요)
  const liveIds = new Set(articles.docs.map((d) => String(d.id)))
  articles.docs = articles.docs.filter((d) => {
    const t = d.translationOf as unknown
    if (!t) return true
    return liveIds.has(String(typeof t === 'object' ? (t as { id: unknown }).id : t))
  })
  // 원문과 번역을 한 묶음으로: 묶음마다 언어별 주소를 모아 검색엔진에 함께 알려요
  const groupOf = (d: (typeof articles.docs)[number]) => {
    const t = d.translationOf as unknown
    return String(t && typeof t === 'object' ? (t as { id: unknown }).id : t || d.id)
  }
  const groups = new Map<string, Record<string, string>>()
  for (const d of articles.docs) {
    if (!d.slug) continue
    const g = groups.get(groupOf(d)) || {}
    const lang = d.lang || 'ko'
    const code = HREFLANG[lang] || lang
    if (!g[code]) g[code] = `${base}/articles/${enc(d.slug)}`
    groups.set(groupOf(d), g)
  }
  const alternatesFor = (d: (typeof articles.docs)[number]) => {
    const g = groups.get(groupOf(d))
    if (!g || Object.keys(g).length < 2) return {}
    return { alternates: { languages: { ...g, ...(g.ko ? { 'x-default': g.ko } : {}) } } }
  }
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/articles`, changeFrequency: 'daily', priority: 0.9 },
    ...SERIES.map((x) => ({ url: `${base}/series/${x.slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    { url: `${base}/essential`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/picks`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/picks/albums`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${base}/playlists`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/contact`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/updates`, changeFrequency: 'daily', priority: 0.4 },
    { url: `${base}/privacy`, changeFrequency: 'yearly', priority: 0.1 },
    ...articles.docs.map((d) => ({
      url: `${base}/articles/${enc(d.slug)}`,
      lastModified: d.updatedAt,
      priority: 0.8,
      ...alternatesFor(d),
    })),
    ...artistDocs.map((d) => ({
      url: `${base}/artists/${enc(d.slug)}`,
      lastModified: d.updatedAt,
      priority: 0.6,
    })),
    ...genres.docs
      .filter((d) => getGenreRead(d.slug || '')) // 장르 읽기 글이 있는 장르만
      .map((d) => ({
      url: `${base}/genres/${enc(d.slug)}`,
      lastModified: d.updatedAt,
      priority: getGenreRead(d.slug || '') ? 0.7 : 0.4,
      ...(getGenreRead(d.slug || '') ? { alternates: { languages: genreReadAlternates(d.slug || '', base) } } : {}),
    })),
    // 장르 읽기 번역판
    ...genreReadSlugs().flatMap((slug) =>
      READ_LANGS.filter((l) => l !== 'ko').map((l) => ({
        url: `${base}${genreReadHref(slug, l)}`,
        priority: 0.7,
        alternates: { languages: genreReadAlternates(slug, base) },
      })),
    ),
    ...pickDocs.map((d) => ({
      url: `${base}/picks/${d.id}`,
      lastModified: d.updatedAt,
      priority: 0.5,
    })),
    ...playlists.docs.map((d) => ({
      url: `${base}/playlists/${d.slug}`,
      lastModified: d.updatedAt,
      priority: 0.6,
    })),
    ...releases.docs.flatMap((d) => {
      const slug = artistSlug.get(Number(d.artist))
      return slug
        ? [{ url: `${base}/artists/${enc(slug)}/music/${d.id}`, lastModified: d.updatedAt, priority: 0.5 }]
        : []
    }),
  ]
}
