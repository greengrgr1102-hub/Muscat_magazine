import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 이미지 일본어 대체 텍스트·사진 설명: 일본어 기사에서만 쓰고, 비어 있으면 한국어 글이 나와요
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "alt_ja" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "caption_ja" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "media" DROP COLUMN IF EXISTS "alt_ja";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "caption_ja";`)
}
