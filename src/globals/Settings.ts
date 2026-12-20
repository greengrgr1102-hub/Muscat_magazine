import { bust } from '@/lib/revalidate'
import type { GlobalConfig } from 'payload'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: '사이트 설정',
  admin: { group: '설정' },
  access: { read: () => true },
  hooks: { afterChange: [bust('site-settings')] },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: '홈',
          fields: [
            { name: 'heroLine1', label: '큰 제목 1줄', type: 'text', defaultValue: 'Music, picked' },
            { name: 'heroLine2', label: '큰 제목 2줄 (기울임체)', type: 'text', defaultValue: 'by ear.' },
            {
              name: 'heroIntro',
              label: '소개 문장',
              type: 'textarea',
              defaultValue:
                '머스캣 매거진은 에디터의 귀로 고른 음악을 소개합니다.\n사운드가 신선한 앨범을 리뷰하고, 지금 들어야 할 곡을\n고르고, 그 음악을 만든 사람을 만납니다.',
            },
          ],
        },
        {
          label: '연락처·SNS',
          fields: [
            { name: 'email', label: '대표 이메일', type: 'email', defaultValue: 'hello@muscatmagazine.com' },
            { name: 'instagramHandle', label: '인스타그램 계정', type: 'text', defaultValue: '@muscat.magazine' },
            { name: 'instagramUrl', label: '인스타그램 주소', type: 'text', defaultValue: 'https://instagram.com/' },
            { name: 'youtubeUrl', label: '유튜브 주소', type: 'text' },
            { name: 'blogUrl', label: '블로그 주소', type: 'text' },
          ],
        },
        {
          label: '검색·광고 등록',
          description: '구글·네이버에 사이트를 등록할 때 받는 확인 코드와 구글 애드센스 번호를 넣는 곳이에요.',
          fields: [
            {
              name: 'googleVerification',
              label: '구글 Search Console 확인 코드',
              type: 'text',
              admin: {
                description:
                  '서치 콘솔 「HTML 태그」의 메타태그를 통째로 붙여도 돼요. 여러 개면 쉼표로 이어 주세요. 옛 주소(vercel.app) 코드는 따로 넣지 않아도 항상 들어가요.',
              },
            },
            {
              name: 'naverVerification',
              label: '네이버 서치어드바이저 확인 코드',
              type: 'text',
              admin: { description: '<meta name="naver-site-verification" content="여기 값"> 에서 content 값만 붙여 넣으세요.' },
            },
            {
              name: 'adsenseId',
              label: '구글 애드센스 게시자 ID',
              type: 'text',
              admin: {
                description:
                  'pub-로 시작하는 번호 (예: pub-1234567890123456). 애드센스에서 받은 코드를 통째로 붙여 넣어도 번호만 골라 써요. 넣으면 모든 페이지에 애드센스 코드가 들어가고 /ads.txt가 켜져요. 비우면 둘 다 꺼져요.',
              },
            },
          ],
        },
        {
          label: '풋터',
          fields: [
            {
              name: 'footerLine',
              label: '풋터 문구',
              type: 'textarea',
              defaultValue: '좋은 음악을 만나면\n가장 먼저 알려 드릴게요.',
            },
            {
              name: 'businessInfo',
              label: '사업자 정보 (Shop 오픈 시 입력)',
              type: 'textarea',
              admin: {
                description:
                  '상호, 대표자, 사업자등록번호, 통신판매업 신고번호, 주소, 연락처, 호스팅 제공자. 비워 두면 풋터에 표시되지 않습니다.',
              },
            },
          ],
        },
      ],
    },
  ],
}

export const AboutPage: GlobalConfig = {
  slug: 'about-page',
  label: 'About 페이지',
  admin: { group: '설정' },
  access: { read: () => true },
  fields: [
    {
      name: 'statement',
      label: '첫 문장',
      type: 'textarea',
      defaultValue: '머스캣 매거진은 에디터의 귀로 고른 음악을\n세상에 내놓는 인디 음악 매거진입니다.',
    },
    { name: 'image', label: '대표 이미지', type: 'upload', relationTo: 'media' },
    { name: 'approachTitle', label: 'Approach 제목', type: 'text', defaultValue: '사운드로 고릅니다.' },
    {
      name: 'approach',
      label: 'Approach 문단',
      type: 'array',
      maxRows: 3,
      fields: [{ name: 'text', label: '문단', type: 'textarea', required: true }],
    },
    {
      name: 'coverage',
      label: '하는 일',
      type: 'array',
      fields: [
        { name: 'title', label: '이름', type: 'text', required: true },
        { name: 'description', label: '설명', type: 'text' },
        {
          name: 'type',
          label: '연결할 글 종류',
          type: 'select',
          options: [
            { label: 'Album Review', value: 'review' },
            { label: 'Interview', value: 'interview' },
            { label: 'Curation', value: 'playlist' },
            { label: 'Release', value: 'release' },
          ],
        },
      ],
    },
    {
      name: 'principles',
      label: '원칙',
      type: 'array',
      fields: [
        { name: 'title', label: '원칙', type: 'textarea', required: true },
        { name: 'description', label: '설명', type: 'textarea' },
      ],
    },
    {
      name: 'editors',
      label: '에디터 소개',
      type: 'array',
      labels: { singular: '에디터', plural: '에디터' },
      admin: { description: 'About 페이지 아래쪽 "Editors"에 나와요. 여러 명이면 순서대로 추가하세요.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', label: '이름', type: 'text', required: true, admin: { width: '50%' } },
            { name: 'role', label: '역할', type: 'text', admin: { width: '50%', description: '예: 발행인·에디터' } },
          ],
        },
        { name: 'photo', label: '사진 (4:5)', type: 'upload', relationTo: 'media' },
        { name: 'bio', label: '소개', type: 'textarea', admin: { description: '어떤 음악을 듣고, 왜 이 매거진을 하는지 짧게' } },
        {
          name: 'listening',
          label: '요즘 자주 듣는 것 (선택)',
          type: 'text',
          admin: { description: '예: 일본 시티팝, 대만 드림팝' },
        },
        {
          name: 'links',
          label: '링크',
          type: 'array',
          admin: { initCollapsed: true },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'label', label: '이름', type: 'text', required: true, admin: { width: '40%', description: '예: Instagram' } },
                { name: 'url', label: '주소', type: 'text', required: true, admin: { width: '60%' } },
              ],
            },
          ],
        },
      ],
    },
  ],
}
