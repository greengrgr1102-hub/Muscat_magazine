import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 아티스트 성별에 「논바이너리」 선택지 추가
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`ALTER TYPE "public"."enum_artist_info_gender" ADD VALUE IF NOT EXISTS 'nonbinary';`)
}

// Postgres는 enum 값을 지울 수 없어서 되돌리기는 아무것도 하지 않아요.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`SELECT 1;`)
}
