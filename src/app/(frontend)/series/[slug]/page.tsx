import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CardGrid } from '@/components/ui'
import { findArticles } from '@/lib/data'
import { SERIES, seriesBySlug } from '@/lib/series'

export const revalidate = 300

type Params = Promise<{ slug: string }>

export function generateStaticParams() {
  return SERIES.map((s) => ({ slug: s.slug }))
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const s = seriesBySlug((await params).slug)
  if (!s) return {}
  return { title: s.name, description: s.description, alternates: { canonical: `/series/${s.slug}` } }
}

export default async function SeriesPage({ params }: { params: Params }) {
  const s = seriesBySlug((await params).slug)
  if (!s) notFound()
  const res = await findArticles({ where: { type: { equals: s.type } }, limit: 60 })
  return (
    <>
      <section className="page-title wrap">
        <h1 className="page-title__h">
          <span className="display-lg">{s.name}</span>
          <sup className="label">{res.totalDocs}</sup>
        </h1>
        <p className="muted page-title__desc">
          {s.tagline}
          <br />
          {s.description}
        </p>
      </section>
      <section className="wrap section">
        <CardGrid articles={res.docs} empty="첫 글을 준비하고 있어요. 곧 올라옵니다." />
        <p className="series-more">
          <Link href="/articles">← 모든 글 보기</Link>
        </p>
      </section>
    </>
  )
}
