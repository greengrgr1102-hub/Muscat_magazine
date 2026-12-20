'use client'
import { upload } from '@vercel/blob/client'
import { useState } from 'react'
import { resizeImage } from '@/lib/resizeImage'

// 스튜디오 「발매 · 음원」 — 피그마 H. 발매(밴드캠프 방식) S9 · S10
// 발매 목록 + 새 발매/고치기: 커버 · 종류 · 트랙(MP3 스트리밍 + WAV 다운로드) · 가사 · 가격 · 권리 확인
type Track = {
  title: string
  duration: number | null
  mp3: string | null
  hasWav?: boolean
  wav?: string | null
  lyrics: string | null
}
export type Rel = {
  id: number
  title: string
  kind: string
  kindLabel: string
  releaseDate: string | null
  coverUrl: string | null
  coverId: number | null
  about: string | null
  price: number
  trackPrice: number | null
  status: 'draft' | 'published'
  plays: number
  tracks: Track[]
  href: string
  got?: number
  wavs?: (string | null)[]
}
type EditTrack = {
  key: string
  title: string
  duration: number | null
  mp3: string | null
  wav: string | null
  lyrics: string
  showLyrics: boolean
  busy: '' | 'mp3' | 'wav'
  pct: number
}
type Draft = {
  id: number | null
  title: string
  kind: string
  releaseDate: string
  cover: { id: number; url: string } | null
  about: string
  price: string
  trackPrice: string
  tracks: EditTrack[]
  rights: boolean
}

const KINDS: [string, string][] = [
  ['single', '싱글'],
  ['ep', 'EP'],
  ['album', '앨범'],
  ['demo', '데모 · 라이브'],
]
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
const key = () => Math.random().toString(36).slice(2, 9)
const mmss = (s: number | null) =>
  s == null ? '' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const won = (n: number) => `₩${n.toLocaleString('ko-KR')}`
const REASON: Record<string, string> = {
  title: '제목을 적어 주세요.',
  rights: '공개하려면 「권리를 직접 갖고 있어요」에 체크해 주세요.',
  mp3: '공개하려면 모든 트랙에 MP3(스트리밍용)를 올려 주세요.',
}

const blank = (): Draft => ({
  id: null,
  title: '',
  kind: 'single',
  releaseDate: today(),
  cover: null,
  about: '',
  price: '0',
  trackPrice: '',
  tracks: [],
  rights: false,
})

function fromRel(r: Rel): Draft {
  return {
    id: r.id,
    title: r.title,
    kind: r.kind,
    releaseDate: (r.releaseDate || '').slice(0, 10) || today(),
    cover: r.coverId && r.coverUrl ? { id: r.coverId, url: r.coverUrl } : null,
    about: r.about || '',
    price: String(r.price || 0),
    trackPrice: r.trackPrice == null ? '' : String(r.trackPrice),
    tracks: r.tracks.map((t, i) => ({
      key: key(),
      title: t.title,
      duration: t.duration,
      mp3: t.mp3,
      wav: r.wavs?.[i] || null,
      lyrics: t.lyrics || '',
      showLyrics: false,
      busy: '',
      pct: 0,
    })),
    rights: r.status === 'published',
  }
}

const audioLength = (file: File) =>
  new Promise<number | null>((ok) => {
    const url = URL.createObjectURL(file)
    const a = new Audio()
    a.preload = 'metadata'
    a.onloadedmetadata = () => {
      ok(Number.isFinite(a.duration) ? Math.round(a.duration) : null)
      URL.revokeObjectURL(url)
    }
    a.onerror = () => {
      ok(null)
      URL.revokeObjectURL(url)
    }
    a.src = url
  })

export function StudioMusic({ initial, artistSlug }: { initial: Rel[]; artistSlug: string }) {
  const [list, setList] = useState(initial)
  const [d, setD] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const set = (p: Partial<Draft>) => setD((cur) => (cur ? { ...cur, ...p } : cur))
  const setTrack = (k: string, p: Partial<EditTrack>) =>
    setD((cur) => (cur ? { ...cur, tracks: cur.tracks.map((t) => (t.key === k ? { ...t, ...p } : t)) } : cur))

  async function pickCover(input: HTMLInputElement) {
    const f = input.files?.[0]
    input.value = ''
    if (!f) return
    setMsg('')
    try {
      const blob = await resizeImage(f, 2000, 0.9)
      const fd = new FormData()
      fd.append('file', blob, 'cover.jpg')
      const r = await fetch('/studio/api/photo', { method: 'POST', body: fd })
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; id?: number; url?: string }
      if (j.ok && j.id) set({ cover: { id: j.id, url: j.url || '' } })
      else setMsg('커버를 올리지 못했어요.')
    } catch {
      setMsg('커버를 올리지 못했어요.')
    }
  }

  async function putAudio(k: string, kind: 'mp3' | 'wav', input: HTMLInputElement) {
    const f = input.files?.[0]
    input.value = ''
    if (!f) return
    setMsg('')
    setTrack(k, { busy: kind, pct: 0 })
    try {
      const dur = kind === 'mp3' ? await audioLength(f) : null
      const safe = f.name.replace(/[^\w.\-]+/g, '_').slice(-80)
      const res = await upload(`studio/${artistSlug}/${kind}/${safe}`, f, {
        access: 'public',
        handleUploadUrl: '/studio/api/audio',
        multipart: f.size > 20 * 1024 * 1024,
        onUploadProgress: (e) => setTrack(k, { pct: Math.round(e.percentage) }),
      })
      setTrack(k, kind === 'mp3' ? { mp3: res.url, duration: dur, busy: '' } : { wav: res.url, busy: '' })
    } catch (e) {
      setTrack(k, { busy: '' })
      setMsg(`음원을 올리지 못했어요. ${(e as Error).message || ''}`.trim())
    }
  }

  function addTracks(input: HTMLInputElement) {
    const files = [...(input.files || [])]
    input.value = ''
    if (!files.length || !d) return
    const fresh: EditTrack[] = files.map((f) => ({
      key: key(),
      title: f.name.replace(/\.[^.]+$/, '').replace(/^\d+[\s._-]+/, ''),
      duration: null,
      mp3: null,
      wav: null,
      lyrics: '',
      showLyrics: false,
      busy: '',
      pct: 0,
    }))
    setD({ ...d, tracks: [...d.tracks, ...fresh] })
    // 고른 파일을 바로 올려요 — MP3면 스트리밍용, WAV면 다운로드용
    fresh.forEach((t, i) => {
      const f = files[i]
      const kind = /wav|wave/i.test(f.type) || /\.wav$/i.test(f.name) ? 'wav' : 'mp3'
      const dt = new DataTransfer()
      dt.items.add(f)
      const fake = { files: dt.files, value: '' } as unknown as HTMLInputElement
      void putAudio(t.key, kind, fake)
    })
  }

  async function save(status: 'draft' | 'published') {
    if (!d || busy) return
    if (d.tracks.some((t) => t.busy)) return setMsg('음원을 올리는 중이에요. 끝나면 다시 눌러 주세요.')
    setBusy(true)
    setMsg('')
    const r = await fetch('/studio/api/releases', {
      method: d.id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: d.id,
        title: d.title,
        kind: d.kind,
        releaseDate: d.releaseDate,
        coverId: d.cover?.id || null,
        about: d.about,
        price: d.price,
        trackPrice: d.trackPrice,
        tracks: d.tracks.map((t) => ({
          title: t.title,
          duration: t.duration,
          mp3: t.mp3,
          wav: t.wav,
          lyrics: t.lyrics,
        })),
        status,
        rights: d.rights,
      }),
    }).catch(() => null)
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; release?: Rel; reason?: string } | null
    setBusy(false)
    if (!j?.ok || !j.release) return setMsg(REASON[j?.reason || ''] || '저장하지 못했어요. 다시 시도해 주세요.')
    const rel = { ...j.release, wavs: d.tracks.map((t) => t.wav) }
    setList((cur) => (d.id ? cur.map((x) => (x.id === rel.id ? { ...x, ...rel } : x)) : [rel, ...cur]))
    setD(null)
    setMsg(status === 'published' ? '공개했어요. 아티스트 페이지 「Music」에 바로 보여요.' : '임시 저장했어요.')
  }

  async function remove(r: Rel) {
    if (!window.confirm(`「${r.title}」을 지울까요? 받은 팬이 있으면 지우지 않고 비공개로 돌려요.`)) return
    const res = await fetch(`/studio/api/releases?id=${r.id}`, { method: 'DELETE' }).catch(() => null)
    const j = (await res?.json().catch(() => null)) as { ok?: boolean; kept?: boolean } | null
    if (!j?.ok) return setMsg('지우지 못했어요.')
    setList((cur) =>
      j.kept ? cur.map((x) => (x.id === r.id ? { ...x, status: 'draft' } : x)) : cur.filter((x) => x.id !== r.id),
    )
    setMsg(j.kept ? '받은 팬이 있어서 비공개로 돌렸어요.' : '지웠어요.')
  }

  const price = Math.max(0, Math.round(Number(d?.price || 0) || 0))

  if (d)
    return (
      <>
        <div className="studio-title">
          <h1>{d.id ? '발매 고치기' : '새 발매'}</h1>
        </div>
        <p className="studio-desc">커버 · 트랙 · 가격을 정하고 공개해요. 듣기는 누구나 전곡이에요.</p>
        <div className="studio-grid studio-grid--release">
          <div className="studio-card">
            <div className="rel-top">
              <label className="rel-cover">
                {d.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={d.cover.url} alt="커버" />
                ) : (
                  <span>커버 1:1</span>
                )}
                <input type="file" accept="image/*" hidden onChange={(e) => pickCover(e.currentTarget)} />
              </label>
              <div className="rel-meta">
                <div className="rel-kinds" role="radiogroup" aria-label="종류">
                  {KINDS.map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={d.kind === v}
                      className={d.kind === v ? 'is-on' : ''}
                      onClick={() => set({ kind: v })}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <label className="rel-field">
                  <span>제목</span>
                  <input
                    className="studio-input studio-input--line"
                    value={d.title}
                    maxLength={200}
                    onChange={(e) => set({ title: e.target.value })}
                  />
                </label>
                <label className="rel-field">
                  <span>발매일</span>
                  <input
                    className="studio-input studio-input--line"
                    type="date"
                    value={d.releaseDate}
                    onChange={(e) => set({ releaseDate: e.target.value })}
                  />
                </label>
              </div>
            </div>

            <h2 className="studio-card__h">트랙 · {d.tracks.length}</h2>
            <ol className="rel-tracks">
              {d.tracks.map((t, i) => (
                <li key={t.key}>
                  <div className="rel-track">
                    <span className="rel-track__n">{i + 1}</span>
                    <input
                      className="rel-track__title"
                      value={t.title}
                      aria-label={`${i + 1}번 곡 제목`}
                      onChange={(e) => setTrack(t.key, { title: e.target.value })}
                    />
                    <span className="rel-track__len">{mmss(t.duration)}</span>
                    <label className={`rel-chip${t.mp3 ? ' is-ok' : ''}`}>
                      {t.busy === 'mp3' ? `MP3 ${t.pct}%` : t.mp3 ? 'MP3 ✓' : 'MP3 올리기'}
                      <input
                        type="file"
                        accept="audio/mpeg,audio/mp3,.mp3,audio/aac,audio/mp4,.m4a"
                        hidden
                        onChange={(e) => putAudio(t.key, 'mp3', e.currentTarget)}
                      />
                    </label>
                    <label className={`rel-chip${t.wav ? ' is-ok' : ''}`}>
                      {t.busy === 'wav' ? `WAV ${t.pct}%` : t.wav ? 'WAV ✓' : 'WAV 올리기'}
                      <input
                        type="file"
                        accept="audio/wav,audio/x-wav,.wav,audio/flac,.flac"
                        hidden
                        onChange={(e) => putAudio(t.key, 'wav', e.currentTarget)}
                      />
                    </label>
                    <button
                      type="button"
                      className="rel-link"
                      onClick={() => setTrack(t.key, { showLyrics: !t.showLyrics })}
                    >
                      가사
                    </button>
                    <span className="rel-track__move">
                      <button
                        type="button"
                        aria-label="위로"
                        disabled={i === 0}
                        onClick={() =>
                          set({
                            tracks: d.tracks.map((x, j) =>
                              j === i - 1 ? d.tracks[i] : j === i ? d.tracks[i - 1] : x,
                            ),
                          })
                        }
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label="빼기"
                        onClick={() => set({ tracks: d.tracks.filter((x) => x.key !== t.key) })}
                      >
                        ×
                      </button>
                    </span>
                  </div>
                  {t.showLyrics ? (
                    <textarea
                      className="studio-input rel-lyrics"
                      rows={5}
                      value={t.lyrics}
                      placeholder="가사 (선택)"
                      onChange={(e) => setTrack(t.key, { lyrics: e.target.value })}
                    />
                  ) : null}
                </li>
              ))}
            </ol>
            <label className="rel-add">
              + 트랙 추가 (여러 곡 한 번에 고를 수 있어요)
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.flac"
                multiple
                hidden
                onChange={(e) => addTracks(e.currentTarget)}
              />
            </label>
            <p className="studio-hint">MP3는 스트리밍용(누구나 들어요), WAV는 다운로드용(받은 팬만). 한 곡에 둘 다 올려 주세요.</p>
            <label className="rel-field">
              <span>소개 · 크레딧</span>
              <textarea
                className="studio-input"
                rows={4}
                maxLength={3000}
                value={d.about}
                placeholder="작사 · 작곡 / 편곡 / 믹스 · 마스터링 / 이 발매에 대해"
                onChange={(e) => set({ about: e.target.value })}
              />
            </label>
          </div>

          <div className="studio-card">
            <h2 className="studio-card__h">가격</h2>
            <label className="rel-field">
              <span>
                {KINDS.find(([v]) => v === d.kind)?.[1] || '발매'} 가격 (아티스트가 정해요)
              </span>
              <span className="rel-price">
                <b>₩</b>
                <input
                  inputMode="numeric"
                  value={d.price}
                  onChange={(e) => set({ price: e.target.value.replace(/[^\d]/g, '') })}
                />
              </span>
            </label>
            <p className="studio-hint">
              {price === 0
                ? '0원이면 로그인 회원이 「무료로 받기」로 내려받아요.'
                : `팬은 ${won(price)} 이상 낼 수 있어요.`}
            </p>
            {price > 0 ? (
              <p className="rel-later">
                결제는 사업자 등록 · 결제대행 계약 뒤에 열려요. 그 전까지 이 발매는 듣기만 되고, 받기 버튼은 「곧
                구매할 수 있어요」로 보여요.
              </p>
            ) : null}
            <label className="rel-check">
              <input type="checkbox" checked={d.rights} onChange={(e) => set({ rights: e.target.checked })} />
              <span>이 음원의 권리를 직접 갖고 있어요 (유통 계약 · 공동 작업자 확인)</span>
            </label>
            <p className="studio-note">
              유통사에 맡긴 곡은 계약상 여기서 공개 · 판매할 수 없을 수 있어요. 데모 · 라이브 · 미발표곡부터 올려
              보는 걸 권해요.
            </p>
            <div className="studio-actions">
              <button
                type="button"
                className="studio-btn studio-btn--dark"
                disabled={busy}
                onClick={() => save('published')}
              >
                {busy ? '저장하는 중…' : '공개하기'}
              </button>
              <button type="button" className="studio-btn" disabled={busy} onClick={() => save('draft')}>
                임시 저장
              </button>
              <button type="button" className="studio-btn" onClick={() => setD(null)}>
                취소
              </button>
            </div>
            {msg ? (
              <p className="studio-msg" role="status">
                {msg}
              </p>
            ) : null}
          </div>
        </div>
      </>
    )

  const plays = list.reduce((n, r) => n + (r.plays || 0), 0)
  const got = list.reduce((n, r) => n + (r.got || 0), 0)
  return (
    <>
      <div className="studio-title">
        <h1>발매 · 음원</h1>
        <button type="button" className="studio-btn studio-btn--dark" onClick={() => setD(blank())}>
          + 새 발매
        </button>
      </div>
      <p className="studio-desc">
        싱글 · EP · 앨범 · 데모를 올리면 아티스트 페이지 「Music」에 쌓여요. 재생바에서 전곡을 들을 수 있어요.
      </p>
      {msg ? (
        <p className="studio-msg" role="status">
          {msg}
        </p>
      ) : null}
      <div className="studio-stats">
        <div className="studio-card studio-stat">
          <span>전곡 들은 횟수</span>
          <b>{plays.toLocaleString('ko-KR')}</b>
        </div>
        <div className="studio-card studio-stat">
          <span>받은 팬</span>
          <b>{got.toLocaleString('ko-KR')}</b>
        </div>
        <div className="studio-card studio-stat">
          <span>발매</span>
          <b>{list.length}</b>
        </div>
      </div>
      {list.length ? (
        <ul className="rel-grid">
          {list.map((r) => (
            <li key={r.id} className="studio-card rel-card">
              <div className="rel-card__cover">
                {r.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.coverUrl} alt="" />
                ) : null}
              </div>
              <strong>{r.title}</strong>
              <span className="studio-hint">
                {r.kindLabel} · {(r.releaseDate || '').slice(0, 10).replace(/-/g, '. ')} · {r.tracks.length}곡
              </span>
              <span className="rel-card__row">
                <span className={`rel-chip${r.status === 'published' ? ' is-ok' : ''}`}>
                  {r.status === 'draft' ? '공개 전' : r.price ? won(r.price) : '무료 받기'}
                </span>
                <span className="studio-hint">
                  {r.plays.toLocaleString('ko-KR')} 들음 · {(r.got || 0).toLocaleString('ko-KR')} 받음
                </span>
              </span>
              <span className="studio-actions">
                <button type="button" className="studio-btn" onClick={() => setD(fromRel(r))}>
                  수정
                </button>
                {r.status === 'published' ? (
                  <a className="studio-btn" href={r.href} target="_blank" rel="noreferrer">
                    페이지 보기
                  </a>
                ) : null}
                <button type="button" className="studio-btn" onClick={() => remove(r)}>
                  삭제
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="studio-card">
          <p className="studio-hint">
            아직 올린 발매가 없어요. 「+ 새 발매」로 데모 · 라이브 · 미발표곡부터 올려 보세요.
          </p>
        </div>
      )}
    </>
  )
}
