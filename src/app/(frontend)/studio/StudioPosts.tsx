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
  new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }).format(
    new Date(iso),
  )

// 스튜디오 — 소식 쓰기 · 올린 소식 고치기 · 지우기
export function StudioPosts({ initial }: { initial: Post[] }) {
  const [posts, setPosts] = useState(initial)
  const [editing, setEditing] = useState<number | null>(null)
  const [body, setBody] = useState('')
  const [images, setImages] = useState<Img[]>([])
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLDivElement>(null)

  const reset = () => {
    setEditing(null)
    setBody('')
    setImages([])
    setMsg('')
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return
    setMsg('')
    const room = PHOTOS - images.length
    const list = [...files].slice(0, room)
    if (files.length > room) setMsg(`사진은 ${PHOTOS}장까지 올릴 수 있어요.`)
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
        if (j.ok && j.id) setImages((cur) => [...cur, { id: j.id!, url: j.url || '' }].slice(0, PHOTOS))
        else setMsg('사진을 올리지 못했어요. 다시 시도해 주세요.')
      } catch {
        setMsg('사진을 올리지 못했어요. 다시 시도해 주세요.')
      } finally {
        setUploading((n) => n - 1)
      }
    }
    if (fileRef.current) fileRef.current.value = ''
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
      setMsg(r?.status === 401 ? '로그인이 풀렸어요. 다시 로그인해 주세요.' : '올리지 못했어요. 다시 시도해 주세요.')
      return
    }
    const post = j.post
    setPosts((cur) =>
      editing ? cur.map((p) => (p.id === post.id ? { ...post, hidden: p.hidden } : p)) : [post, ...cur],
    )
    reset()
    setMsg(editing ? '고쳤어요.' : '올렸어요. 아티스트 페이지에 바로 보여요.')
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

  return (
    <div className="studio-cols">
      <div className="studio-compose" ref={formRef}>
        <p className="label">{editing ? '소식 고치기' : '새 소식'}</p>
        <textarea
          className="studio-input"
          value={body}
          maxLength={MAX}
          rows={7}
          placeholder="공연 소식, 발매, 근황… 자유롭게 적어 주세요."
          onChange={(e) => setBody(e.target.value)}
          aria-label="소식 내용"
        />
        <div className="studio-photos">
          {images.map((img, i) => (
            <div key={img.id} className="studio-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={`사진 ${i + 1}`} />
              <button
                type="button"
                className="studio-photo__x"
                aria-label={`사진 ${i + 1} 빼기`}
                onClick={() => setImages((cur) => cur.filter((x) => x.id !== img.id))}
              >
                ×
              </button>
              {i === 0 ? <span className="studio-photo__main">대표</span> : null}
            </div>
          ))}
          {Array.from({ length: uploading }).map((_, i) => (
            <div key={`u${i}`} className="studio-photo studio-photo--loading">
              올리는 중…
            </div>
          ))}
          {images.length + uploading < PHOTOS ? (
            <label className="studio-photo studio-photo--add">
              <span aria-hidden="true">+</span>
              <span className="sr-only">사진 추가</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => addPhotos(e.target.files)}
              />
            </label>
          ) : null}
        </div>
        <p className="small muted">사진은 {PHOTOS}장까지 · 한 장 10MB 이하 · 첫 장이 카드 대표 사진</p>
        <div className="studio-compose__foot">
          <span className="small muted">
            {body.length.toLocaleString()} / {MAX.toLocaleString()}
          </span>
          <div className="studio-compose__btns">
            {editing ? (
              <button type="button" className="btn btn--outline" onClick={reset}>
                <span>취소</span>
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn--filled"
              disabled={!body.trim() || busy || uploading > 0}
              onClick={submit}
            >
              <span>{busy ? '올리는 중…' : editing ? '고치기' : '올리기'}</span>
            </button>
          </div>
        </div>
        {msg ? (
          <p className="small studio-msg" role="status">
            {msg}
          </p>
        ) : null}
      </div>

      <div className="studio-list">
        <p className="label">올린 소식 · {posts.length}</p>
        {posts.length ? (
          <ul className="studio-posts">
            {posts.map((p) => (
              <li key={p.id} className={editing === p.id ? 'is-editing' : ''}>
                <p className="small muted">
                  {day(p.createdAt)}
                  {p.images.length ? ` · 사진 ${p.images.length}` : ''}
                  {p.hidden ? ' · 에디터가 숨김' : ''}
                </p>
                <p className="studio-posts__body">{p.body}</p>
                <p className="studio-posts__act">
                  <button type="button" className="text-btn" onClick={() => edit(p)}>
                    수정
                  </button>
                  <button type="button" className="text-btn" onClick={() => remove(p)}>
                    삭제
                  </button>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">아직 올린 소식이 없어요. 첫 소식을 남겨 보세요.</p>
        )}
      </div>
    </div>
  )
}
