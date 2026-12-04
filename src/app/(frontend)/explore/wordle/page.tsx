import type { Metadata } from 'next'
import { ExploreTabs } from '@/components/ExploreTabs'
import { Wordle } from './Wordle'

export const metadata: Metadata = {
  title: '아티스트 워들',
  description:
    '하루에 한 문제. 아티스트(또는 앨범) 이름을 넣으면 정답과 구성·성별·나라·연도·장르를 비교해 줘요. 10번 안에 맞혀 보세요.',
  alternates: { canonical: '/explore/wordle' },
}

export default function WordlePage() {
  return (
    <>
      <section className="page-title wrap wd-title">
        <p className="label">Artist Wordle</p>
        <h1 className="page-title__h">
          <span className="display-lg">아티스트 워들</span>
        </h1>
        <p className="muted page-title__desc">
          하루에 한 문제. 아티스트 맞히기와 앨범 맞히기 중에 골라 보세요.
          <br />
          이름을 넣으면 정답과 항목별로 비교해 줘요.
          <br />
          10번 안에 맞혀 보세요.
        </p>
      </section>
      <ExploreTabs />
      <Wordle />
    </>
  )
}
