// 애드센스 게시자 번호만 골라내요. "ca-pub-…", 코드 전체, ads.txt 한 줄 무엇을 붙여 넣어도 pub-숫자만 남겨요.
export function adsensePub(v?: string | null): string | null {
  const m = v?.match(/pub-(\d{10,20})/)
  return m ? `pub-${m[1]}` : null
}
