import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 아티스트 데뷔작(자동, Spotify 기준) 칸
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "debut_title" varchar;
  ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "debut_date" varchar;
  ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "debut_cover" varchar;
  ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "spotify_artist_id" varchar;
  ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "debut_checked_at" timestamp(3) with time zone;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "artists" DROP COLUMN IF EXISTS "debut_title";
  ALTER TABLE "artists" DROP COLUMN IF EXISTS "debut_date";
  ALTER TABLE "artists" DROP COLUMN IF EXISTS "debut_cover";
  ALTER TABLE "artists" DROP COLUMN IF EXISTS "spotify_artist_id";
  ALTER TABLE "artists" DROP COLUMN IF EXISTS "debut_checked_at";`)
}
