import { notFound, permanentRedirect } from 'next/navigation'
import { getArticle } from '@/lib/data'

// 옛 주소 살리기 — 예전에 구글에 올라간 /interview-해파 같은 주소(글 주소가 맨 앞에 있던 시절)를
// 지금 주소 /articles/interview-해파 로 영구 이동(308)시켜요. 그런 글이 없으면 그냥 404.
// (/picks, /artists 같은 정해진 페이지는 이 파일보다 먼저 잡혀요)
export default async function OldArticlePath({ params }: { params: Promise<{ slug: string }> }) {
  const slug = decodeURIComponent((await params).slug)
  const article = await getArticle(slug).catch(() => null)
  if (!article?.slug) notFound()
  permanentRedirect(`/articles/${encodeURIComponent(article.slug)}`)
}
