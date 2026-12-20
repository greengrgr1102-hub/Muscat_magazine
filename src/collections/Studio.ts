import type { CollectionConfig } from 'payload'
import { slugify } from './fields'

// 아티스트 스튜디오 1차 (2026-12-19) — 소식 · 팬레터
// 사이트 화면에서는 서버가 직접(overrideAccess) 읽고 쓰고, 관리자 화면은 에디터만 열 수 있어요.
const admin = ({ req }: { req: { user?: unknown } }) => Boolean(req.user)
const adminOnly = { create: admin, read: admin, update: admin, delete: admin }

// 스튜디오 신청 — My Room에서 아티스트가 신청하고, 에디터가 여기서 승인해요.
// 승인하면 그 회원이 아티스트 페이지 주인이 돼요 (회원 → 「스튜디오」 칸).
export const StudioRequests: CollectionConfig = {
  slug: 'studio-requests',
  labels: { singular: '스튜디오 신청', plural: '스튜디오 신청' },
  admin: {
    group: '아티스트 스튜디오',
    useAsTitle: 'snsUrl',
    components: { beforeListTable: ['/components/admin/StudioApprovals#StudioApprovals'] },
    defaultColumns: [
      'artist',
      'newArtistName',
      'snsUrl',
      'verifyCode',
      'verified',
      'status',
      'createdAt',
    ],
    description:
      '신청한 분은 공식 SNS 계정으로 머스캣 인스타그램에 「인증 코드」를 DM으로 보내요. 그 DM이 적힌 공식 계정에서 왔고 코드가 맞으면 아래 표의 「승인」을 누르세요.',
  },
  defaultSort: '-createdAt',
  access: adminOnly,
  fields: [
    {
      name: 'status',
      label: '상태',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: '대기', value: 'pending' },
        { label: '승인', value: 'approved' },
        { label: '거절', value: 'rejected' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'verified',
      label: '인증 확인함 (공식 SNS에서 코드 DM 받음)',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'member',
      label: '신청 회원 (구글)',
      type: 'relationship',
      relationTo: 'members',
      admin: { readOnly: true },
    },
    {
      name: 'artist',
      label: '아티스트 페이지',
      type: 'relationship',
      relationTo: 'artists',
      admin: {
        description:
          '비어 있으면 사이트에 페이지가 아직 없는 아티스트(신인)예요. 승인하면 아래 「새 아티스트 이름」으로 페이지가 자동으로 만들어져요. 이미 있는 페이지면 여기서 골라 주세요.',
      },
    },
    {
      name: 'newArtistName',
      label: '새 아티스트 이름 (페이지가 없을 때)',
      type: 'text',
    },
    {
      name: 'listenUrl',
      label: '음악 들을 수 있는 곳 (선택)',
      type: 'text',
      admin: { description: '스포티파이 · 멜론 · 유튜브 · 사운드클라우드 · 밴드캠프 등' },
    },
    {
      name: 'snsUrl',
      label: '공식 SNS 계정',
      type: 'text',
      required: true,
      admin: { description: '이 계정에서 인증 코드 DM이 와야 해요.' },
    },
    {
      name: 'verifyCode',
      label: '인증 코드',
      type: 'text',
      admin: {
        readOnly: true,
        description: '신청할 때 자동으로 만들어져요. DM으로 온 코드와 같은지 확인하세요.',
      },
    },
    {
      name: 'contactEmail',
      label: '연락 메일 (선택)',
      type: 'email',
    },
    { name: 'note', label: '신청 메모', type: 'textarea' },
    {
      name: 'rejectReason',
      label: '거절 이유',
      type: 'textarea',
      admin: {
        description: '거절하면 신청한 분의 My Room에 이 이유가 보여요.',
        condition: (d) => d?.status === 'rejected',
      },
    },
  ],
  hooks: {
    // 페이지가 없는 신인을 승인하면 아티스트 페이지를 먼저 만들어 연결해요
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const approving = data.status === 'approved' && originalDoc?.status !== 'approved'
        const hasArtist = data.artist ?? originalDoc?.artist
        const name = String(data.newArtistName ?? originalDoc?.newArtistName ?? '').trim()
        if (!approving || hasArtist || !name) return data
        const sns = String(data.snsUrl ?? originalDoc?.snsUrl ?? '')
        const listen = String(data.listenUrl ?? originalDoc?.listenUrl ?? '')
        const service = (u: string) =>
          /instagram\.com/i.test(u)
            ? 'instagram'
            : /spotify\.com/i.test(u)
              ? 'spotify'
              : /melon\.com/i.test(u)
                ? 'melon'
                : /youtu\.?be/i.test(u)
                  ? 'youtube'
                  : /bandcamp\.com/i.test(u)
                    ? 'bandcamp'
                    : /soundcloud\.com/i.test(u)
                      ? 'soundcloud'
                      : /music\.apple\.com/i.test(u)
                        ? 'apple'
                        : 'other'
        const links = [listen, sns]
          .filter((u) => /^https?:\/\//i.test(u))
          .map((url) => ({ service: service(url) as 'other', url }))
        const base = slugify(name) || `artist-${Date.now().toString(36)}`
        const taken = await req.payload.count({
          collection: 'artists',
          where: { slug: { equals: base } },
          overrideAccess: true,
          req,
        })
        const artist = await req.payload.create({
          collection: 'artists',
          data: {
            name,
            slug: taken.totalDocs ? `${base}-${Date.now().toString(36).slice(-4)}` : base,
            links,
          },
          overrideAccess: true,
          req,
        })
        return { ...data, artist: artist.id }
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        const memberId = typeof doc.member === 'object' ? doc.member?.id : doc.member
        const artistId = typeof doc.artist === 'object' ? doc.artist?.id : doc.artist
        if (!memberId || !artistId) return doc
        if (doc.status === 'approved' && previousDoc?.status !== 'approved') {
          await req.payload.update({
            collection: 'members',
            id: memberId,
            data: { studioArtist: artistId },
            overrideAccess: true,
            req,
          })
        } else if (previousDoc?.status === 'approved' && doc.status !== 'approved') {
          const m = await req.payload
            .findByID({ collection: 'members', id: memberId, depth: 0, overrideAccess: true, req })
            .catch(() => null)
          const cur =
            m && (typeof m.studioArtist === 'object' ? m.studioArtist?.id : m.studioArtist)
          if (cur === artistId)
            await req.payload.update({
              collection: 'members',
              id: memberId,
              data: { studioArtist: null },
              overrideAccess: true,
              req,
            })
        }
        return doc
      },
    ],
  },
}

// 소식 — 아티스트가 스튜디오에서 쓰고, 아티스트 페이지에 카드로 쌓여요 (누구나 읽기)
export const ArtistPosts: CollectionConfig = {
  slug: 'artist-posts',
  labels: { singular: '아티스트 소식', plural: '아티스트 소식' },
  admin: {
    group: '아티스트 스튜디오',
    useAsTitle: 'body',
    defaultColumns: ['artist', 'body', 'hidden', 'createdAt'],
    description: '아티스트가 직접 쓴 소식이에요. 신고된 소식은 「숨김」으로 가릴 수 있어요.',
  },
  defaultSort: '-createdAt',
  access: adminOnly,
  fields: [
    {
      name: 'artist',
      label: '아티스트',
      type: 'relationship',
      relationTo: 'artists',
      required: true,
      index: true,
    },
    {
      name: 'author',
      label: '쓴 회원',
      type: 'relationship',
      relationTo: 'members',
      admin: { readOnly: true },
    },
    { name: 'body', label: '내용', type: 'textarea', required: true, maxLength: 2000 },
    {
      name: 'images',
      label: '사진 (최대 4장, 첫 장이 대표)',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      maxRows: 4,
    },
    {
      name: 'hidden',
      label: '숨김 (신고 처리)',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
  ],
}

// 팬레터 — 팬(로그인 회원)이 쓰고 아티스트가 답장하는 1:1 편지. 보낸 팬과 아티스트만 봐요.
// 에디터는 신고된 편지만 열어 보는 게 원칙이에요.
export const FanLetters: CollectionConfig = {
  slug: 'fan-letters',
  labels: { singular: '팬레터', plural: '팬레터' },
  admin: {
    group: '아티스트 스튜디오',
    useAsTitle: 'fromName',
    defaultColumns: ['artist', 'fromName', 'reported', 'hidden', 'createdAt'],
    description:
      '팬레터는 보낸 팬과 아티스트만 보는 편지예요. 「신고됨」이 켜진 편지만 열어서 처리해 주세요 (숨김으로 지우기).',
  },
  defaultSort: '-createdAt',
  access: adminOnly,
  fields: [
    {
      name: 'artist',
      label: '받는 아티스트',
      type: 'relationship',
      relationTo: 'artists',
      required: true,
      index: true,
    },
    {
      name: 'member',
      label: '보낸 회원',
      type: 'relationship',
      relationTo: 'members',
      index: true,
      admin: { readOnly: true, description: '비어 있으면 탈퇴한 회원이에요.' },
    },
    { name: 'fromName', label: '보낸 사람 이름', type: 'text', admin: { readOnly: true } },
    { name: 'body', label: '편지', type: 'textarea', required: true, maxLength: 1000 },
    { name: 'reply', label: '답장', type: 'textarea', maxLength: 1000 },
    { name: 'repliedAt', label: '답장한 때', type: 'date', admin: { readOnly: true } },
    { name: 'readAt', label: '아티스트가 읽은 때', type: 'date', admin: { readOnly: true } },
    {
      name: 'replySeen',
      label: '팬이 답장을 봤음',
      type: 'checkbox',
      defaultValue: false,
      admin: { readOnly: true },
    },
    {
      name: 'reported',
      label: '신고됨',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'blocked',
      label: '아티스트가 이 분을 차단함',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: '켜져 있으면 이 회원은 이 아티스트에게 더 보낼 수 없어요.',
      },
    },
    {
      name: 'hidden',
      label: '숨김 (신고 처리)',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
  ],
}

// 발매 — 밴드캠프처럼 아티스트가 싱글 · EP · 앨범 · 데모/라이브를 올려요 (2026-12-20)
// 듣기는 누구나 전곡(MP3), 받기는 아티스트가 정한 가격 — 0원이면 로그인 회원 무료 받기(WAV · MP3).
// 결제는 사업자 등록 · 결제대행 계약 뒤에 열어요. 그 전까지 가격이 있는 발매는 「곧 구매할 수 있어요」.
export const Releases: CollectionConfig = {
  slug: 'releases',
  labels: { singular: '발매', plural: '발매 (스튜디오)' },
  admin: {
    group: '아티스트 스튜디오',
    useAsTitle: 'title',
    defaultColumns: ['title', 'artist', 'kind', 'price', 'status', 'releaseDate'],
    description: '아티스트가 스튜디오에서 올린 발매예요. 문제가 있으면 「숨김」으로 가릴 수 있어요.',
  },
  defaultSort: '-createdAt',
  access: adminOnly,
  fields: [
    { name: 'artist', label: '아티스트', type: 'relationship', relationTo: 'artists', required: true, index: true },
    { name: 'author', label: '올린 회원', type: 'relationship', relationTo: 'members', admin: { readOnly: true } },
    { name: 'title', label: '제목', type: 'text', required: true },
    {
      name: 'kind',
      label: '종류',
      type: 'select',
      required: true,
      defaultValue: 'single',
      options: [
        { label: '싱글', value: 'single' },
        { label: 'EP', value: 'ep' },
        { label: '앨범', value: 'album' },
        { label: '데모 · 라이브', value: 'demo' },
      ],
    },
    { name: 'releaseDate', label: '발매일', type: 'date' },
    { name: 'cover', label: '커버 (1:1)', type: 'upload', relationTo: 'media' },
    { name: 'about', label: '소개 · 크레딧', type: 'textarea', maxLength: 3000 },
    {
      name: 'price',
      label: '가격 (원, 0이면 무료 받기)',
      type: 'number',
      min: 0,
      defaultValue: 0,
      required: true,
    },
    {
      name: 'trackPrice',
      label: '곡 따로 가격 (원, 비우면 곡 따로 안 팔아요)',
      type: 'number',
      min: 0,
    },
    {
      name: 'tracks',
      label: '트랙',
      type: 'array',
      fields: [
        { name: 'title', label: '곡 제목', type: 'text', required: true },
        { name: 'duration', label: '길이 (초)', type: 'number' },
        { name: 'mp3', label: 'MP3 (스트리밍)', type: 'text' },
        { name: 'wav', label: 'WAV (다운로드)', type: 'text' },
        { name: 'lyrics', label: '가사', type: 'textarea' },
      ],
    },
    {
      name: 'status',
      label: '상태',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: '임시 저장', value: 'draft' },
        { label: '공개', value: 'published' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'rights', label: '권리 확인함', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar', readOnly: true } },
    { name: 'plays', label: '들은 횟수', type: 'number', defaultValue: 0, admin: { position: 'sidebar', readOnly: true } },
    { name: 'hidden', label: '숨김', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
  ],
}

// 내 컬렉션 — 팬이 받거나 산 발매
export const CollectionItems: CollectionConfig = {
  slug: 'collection-items',
  labels: { singular: '받은 발매', plural: '받은 발매 (컬렉션)' },
  admin: { group: '아티스트 스튜디오', defaultColumns: ['release', 'member', 'paid', 'createdAt'] },
  defaultSort: '-createdAt',
  access: adminOnly,
  fields: [
    { name: 'member', label: '회원', type: 'relationship', relationTo: 'members', required: true, index: true },
    { name: 'release', label: '발매', type: 'relationship', relationTo: 'releases', required: true, index: true },
    { name: 'paid', label: '낸 금액 (원)', type: 'number', defaultValue: 0 },
  ],
}

// 팔로우 — 팬이 아티스트를 팔로우
export const Follows: CollectionConfig = {
  slug: 'follows',
  labels: { singular: '팔로우', plural: '팔로우' },
  admin: { group: '아티스트 스튜디오', defaultColumns: ['artist', 'member', 'createdAt'] },
  defaultSort: '-createdAt',
  access: adminOnly,
  fields: [
    { name: 'member', label: '회원', type: 'relationship', relationTo: 'members', required: true, index: true },
    { name: 'artist', label: '아티스트', type: 'relationship', relationTo: 'artists', required: true, index: true },
  ],
}
