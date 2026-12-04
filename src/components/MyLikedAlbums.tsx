'use client'
import { useEffect, useState } from 'react'
import type { PickAlbum } from '@/lib/data'
import { myAlbums } from '@/lib/myAlbums'
import { toast } from '@/lib/toast'
import { AlbumCard } from './AlbumCard'

/** 「내가 좋아요한 앨범」 — 하트 기록은 이 브라우저에만 있어서 여기서 읽어 와요. 아직 없으면 랜덤 앨범을 보여줘요. */
export function MyLikedAlbums({ fallback, mineOnly = false }: { fallback?: PickAlbum[]; mineOnly?: boolean }) {
  const [albums, setAlbums] = useState<PickAlbum[] | null>(null)
  useEffect(() => {
    const keys = myAlbums.list()
    if (!keys.length) {
      setAlbums([])
      return
    }
    let off = false
    fetch(`/picks/albums/mine?keys=${encodeURIComponent(keys.slice(0, 300).join(','))}`)
      .then((r) => (r.ok ? r.json() : { albums: [] }))
      .then((j) => !off && setAlbums(Array.isArray(j.albums) ? j.albums : []))
      .catch(() => !off && setAlbums([]))
    return () => {
      off = true
    }
  }, [])

  if (albums === null) return <p className="muted">불러오는 중…</p>
  if (!albums.length && mineOnly)
    return <p className="muted">아직 좋아요한 앨범이 없어요. 앨범에 하트를 누르면 여기에 모여요.</p>
  if (!albums.length)
    return (
      <>
        <p className="muted">
          아직 좋아요한 앨범이 없어요. 앨범에 하트를 누르면 여기에 모여요.
          <br />
          대신 랜덤으로 보여드려요.
        </p>
        <ul className="palb-grid">
          {(fallback || []).map((a) => (
            <AlbumCard key={a.key} a={a} />
          ))}
        </ul>
      </>
    )
  return (
    <>
      {mineOnly ? (
        <p className="small">
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              const prevKeys = myAlbums.list()
              const prevAlbums = albums
              myAlbums.clear()
              setAlbums([])
              toast({
                text: `좋아요한 앨범 ${prevAlbums.length}개를 비웠어요`,
                undo: () => {
                  myAlbums.restore(prevKeys)
                  setAlbums(prevAlbums)
                },
              })
            }}
          >
            비우기
          </button>
        </p>
      ) : null}
      <ul className="palb-grid">
        {albums.map((a) => (
          <AlbumCard key={a.key} a={a} />
        ))}
      </ul>
    </>
  )
}
