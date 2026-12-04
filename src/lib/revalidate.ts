import { revalidatePath, revalidateTag } from 'next/cache'

// 관리자에서 내용을 고치거나 곡이 새로 들어오면, 같이 쓰는 기억(캐시)을 바로 비워서 화면에 반영해요.
// 실패해도(예: 빌드 중 실행) 저장 자체는 막지 않아요.
export function bust(...tags: string[]) {
  return async () => {
    for (const t of tags) {
      try {
        revalidateTag(t, { expire: 0 })
      } catch {
        /* 무시 */
      }
    }
    try {
      revalidatePath('/', 'layout')
    } catch {
      /* 무시 */
    }
  }
}
