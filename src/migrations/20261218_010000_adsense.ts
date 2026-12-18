import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 사이트 설정에 구글 애드센스 게시자 ID 칸 추가
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "adsense_id" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "adsense_id";`)
}
