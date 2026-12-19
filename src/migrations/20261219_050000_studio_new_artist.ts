import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 스튜디오 신청: 사이트에 페이지가 없는 신인도 신청 (새 아티스트 이름 · 음악 링크)
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "studio_requests" ALTER COLUMN "artist_id" DROP NOT NULL;
  ALTER TABLE "studio_requests" ADD COLUMN IF NOT EXISTS "new_artist_name" varchar;
  ALTER TABLE "studio_requests" ADD COLUMN IF NOT EXISTS "listen_url" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "studio_requests" DROP COLUMN IF EXISTS "new_artist_name";
  ALTER TABLE "studio_requests" DROP COLUMN IF EXISTS "listen_url";`)
}
