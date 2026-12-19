'use client'
import { useRef, useState } from 'react'
import { resizeImage } from '@/lib/resizeImage'

type Img = { id: number; url: string }
type Post = {
  id: number
  body: string
  createdAt: string
  hidden?: boolean
  images: (Img & { alt?: string })[]
}

const MAX = 2000
const PHOTOS = 4
const FILE_MAX = 10 * 1024 * 1024
export const day = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Seoul',
  }).format(new Date(iso))

// 스튜디오 「소식」 — 피그마 PC1: 왼쪽 새 소식 카드(글 · 사진 4칸 · 올리기/미리보기), 오른쪽 올린 소식 카드
export function StudioPosts({
  initial,
  artistName,
  artistSlug,
}: {
  initial: Post[]
  artistName: string
  artistSlug: string
}) {
  const [posts, setPosts] = useState(initial)
  const [editing, setEditing] = useState<number | null>(null)
  const [body, setBody] = useState('')
  const [images, setImages] = useState<Img[]>([])
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [preview, setPreview] = useState(false)
  const [openPost, setOpenPost] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const formRef = useRef<HTMLDivElement>(null)

  const reset = () => {
    setEditing(null)
    setBody('')
    setImages([])
    setPreview(false)
  }

  async function addPhotos(input: HTMLInputElement) {
    const files = input.files
    if (!files?.length) return
    setMsg('')
    const room = PHOTOS - images.length - uploading
    const list = [...files].slice(0, room)
    if (files.length > room) setMsg(`사진은 ${PHOTOS}장까지 올릴 수 있어요.`)
    input.value = ''
    for (const f of list) {
      if (!f.type.startsWith('image/')) continue
      if (f.size > FILE_MAX) {
        setMsg('한 장에 10MB 이하인 사진만 올릴 수 있어요.')
        continue
      }
      setUploading((n) => n + 1)
      try {
        const blob = await resizeImage(f)
        const fd = new FormData()
        fd.append('file', blob, 'photo.jpg')
        const r = await fetch('/studio/api/photo', { method: 'POST', body: fd })
        const j = (await r.json().catch(() => ({}))) as { ok?: boolean; id?: number; url?: string }
        if (j.ok && j.id)
          setImages((cur) => [...cur, { id: j.id!, url: j.url || '' }].slice(0, PHOTOS))
        else setMsg('사진을 올리지 못했어요. 다시 시도해 주세요.')
      } catch {
        setMsg('사진을 올리지 못했어요. 다시 시도해 주세요.')
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  async function submit() {
    const text = body.trim()
    if (!text || busy || uploading) return
    setBusy(true)
    setMsg('')
    const r = await fetch('/studio/api/posts', {
      method: editing ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editing, body: text, images: images.map((i) => i.id) }),
    }).catch(() => null)
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; post?: Post } | null
    setBusy(false)
    if (!j?.ok || !j.post) {
      setMsg(
        r?.status === 401
          ? '로그인이 풀렸어요. 다시 로그인해 주세요.'
          : '올리지 못했어요. 다시 시도해 주세요.',
      )
      return
    }
    const post = j.post
    setPosts((cur) =>
      editing
        ? cur.map((p) => (p.id === post.id ? { ...post, hidden: p.hidden } : p))
        : [post, ...cur],
    )
    setMsg(editing ? '고쳤어요.' : '올렸어요. 아티스트 페이지에 바로 보여요.')
    reset()
  }

  function edit(p: Post) {
    setEditing(p.id)
    setBody(p.body)
    setImages(p.images.map((i) => ({ id: i.id, url: i.url })))
    setMsg('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function remove(p: Post) {
    if (!window.confirm('이 소식을 지울까요? 지우면 되돌릴 수 없어요.')) return
    const r = await fetch(`/studio/api/posts?id=${p.id}`, { method: 'DELETE' }).catch(() => null)
    if (r?.ok) {
      setPosts((cur) => cur.filter((x) => x.id !== p.id))
      if (editing === p.id) reset()
    } else setMsg('지우지 못했어요. 다시 시도해 주세요.')
  }

  const empty = Math.max(0, PHOTOS - images.length - uploading)
  const firstLine = (t: string) => t.trim().split('\n')[0]

  return (
    <>
      <div className="studio-title">
        <h1>소식</h1>
      </div>
      <p className="studio-desc">
        아티스트 페이지에 카드로 쌓여요. 로그인 없이 누구나 읽을 수 있어요.
      </p>

      <div className="studio-grid">
        <div className="studio-card studio-card--compose" ref={formRef}>
          <h2 className="studio-card__h">{editing ? '소식 고치기' : '새 소식'}</h2>
          <textarea
            className="studio-input"
            value={body}
            maxLength={MAX}
            rows={7}
            placeholder="공연 소식, 발매, 근황… 자유롭게 적어 주세요."
            onChange={(e) => setBody(e.target.value)}
            aria-label="소식 내용"
          />
          <div className="studio-slots">
            {images.map((img, i) => (
              <div key={img.id} className="studio-slot studio-slot--img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={`사진 ${i + 1}`} />
                <button
                  type="button"
                  className="studio-slot__x"
                  aria-label={`사진 ${i + 1} 빼기`}
                  onClick={() => setImages((cur) => cur.filter((x) => x.id !== img.id))}
                >
                  ×
                </button>
                {i === 0 ? <span className="studio-slot__main">대표</span> : null}
              </div>
            ))}
            {Array.from({ length: uploading }).map((_, i) => (
              <div key={`u${i}`} className="studio-slot studio-slot--loading">
                올리는 중…
              </div>
            ))}
            {Array.from({ length: empty }).map((_, i) => (
              <label key={`e${i}`} className="studio-slot studio-slot--add">
                <span aria-hidden="true">+</span>
                <span className="sr-only">사진 추가</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) => addPhotos(e.currentTarget)}
                />
              </label>
            ))}
          </div>
          <p className="studio-hint">
            사진은 {PHOTOS}장까지 · 한 장 10MB 이하 · 첫 장이 카드 대표 사진
          </p>
          <div className="studio-actions">
            <button
              type="button"
              className="studio-btn studio-btn--dark"
              disabled={!body.trim() || busy || uploading > 0}
              onClick={submit}
            >
              {busy ? '올리는 중…' : editing ? '고치기' : '올리기'}
            </button>
            <button
              type="button"
              className="studio-btn"
              disabled={!body.trim()}
              onClick={() => setPreview((v) => !v)}
              aria-expanded={preview}
            >
              {preview ? '미리보기 닫기' : '미리보기'}
            </button>
            {editing ? (
              <button type="button" className="studio-btn" onClick={reset}>
                취소
              </button>
            ) : null}
            <span className="studio-count">
              {body.length.toLocaleString()} / {MAX.toLocaleString()}
            </span>
          </div>
          {msg ? (
            <p className="studio-msg" role="status">
              {msg}
            </p>
          ) : null}
          {preview && body.trim() ? (
            <div className="studio-preview">
              <p className="studio-hint">아티스트 페이지에서 이렇게 보여요</p>
              <div className={`news-card${images[0] ? '' : ' news-card--text'}`}>
                {images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={images[0].url} alt="" className="news-card__thumb" />
                ) : null}
                <span className="news-card__text">
                  <span className="news-card__date">
                    오늘{images.length > 1 ? ` · 사진 ${images.length}` : ''}
                  </span>
                  <span className="news-card__body">{body.trim()}</span>
                </span>
              </div>
              <p className="studio-hint">{artistName} 페이지 「소식」 맨 위에 놓여요.</p>
            </div>
          ) : null}
        </div>

        <div className="studio-card studio-card--list">
          <h2 className="studio-card__h studio-card__h--line">올린 소식 · {posts.length}</h2>
          {posts.length ? (
            <ul className="studio-posts">
              {posts.map((p) => (
                <li
                  key={p.id}
                  className={`${editing === p.id ? 'is-editing' : ''}${openPost === p.id ? ' is-open' : ''}`}
                >
                  <button
                    type="button"
                    className="studio-posts__head"
                    aria-expanded={openPost === p.id}
                    onClick={() => setOpenPost((cur) => (cur === p.id ? null : p.id))}
                  >
                    <span className="studio-posts__meta">
                      {day(p.createdAt)}
                      {p.images.length ? ` · 사진 ${p.images.length}` : ''}
                      {p.hidden ? ' · 에디터가 숨김' : ''}
                    </span>
                    <span className="studio-posts__title">
                      {openPost === p.id ? null : firstLine(p.body)}
                    </span>
                  </button>
                  {openPost === p.id ? (
                    <div className="studio-posts__full">
                      <p className="studio-posts__body">{p.body}</p>
                      {p.images.length ? (
                        <div className="studio-posts__imgs">
                          {p.images.map((img, i) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={img.id} src={img.url} alt={img.alt || `사진 ${i + 1}`} />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <p className="studio-posts__act">
                    <button type="button" onClick={() => edit(p)}>
                      수정
                    </button>
                    ·
                    <button type="button" onClick={() => remove(p)}>
                      삭제
                    </button>
                    {openPost === p.id && !p.hidden ? (
                      <>
                        ·
                        <a href={`/artists/${artistSlug}/news/${p.id}`} target="_blank" rel="noreferrer">
                          페이지에서 보기
                        </a>
                      </>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="studio-hint">아직 올린 소식이 없어요. 첫 소식을 남겨 보세요.</p>
          )}
        </div>
      </div>
    </>
  )
}
