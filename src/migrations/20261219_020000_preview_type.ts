import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 글 종류에 「Preview (아티스트 프리뷰)」 추가 + 아티클 언어에 번체 중국어(zh-tw) 값 추가 (빠져 있어서 저장이 안 됐어요)
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`ALTER TYPE "public"."enum_articles_type" ADD VALUE IF NOT EXISTS 'preview';`)
  await db.execute(sql`ALTER TYPE "public"."enum__articles_v_version_type" ADD VALUE IF NOT EXISTS 'preview';`)
  await db.execute(sql`ALTER TYPE "public"."enum_articles_lang" ADD VALUE IF NOT EXISTS 'zh-tw';`)
  await db.execute(sql`ALTER TYPE "public"."enum__articles_v_version_lang" ADD VALUE IF NOT EXISTS 'zh-tw';`)
}

// Postgres는 enum 값을 지울 수 없어서 되돌리기는 아무것도 하지 않아요.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`SELECT 1;`)
}
