import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 관리자 「수익·통계」 탭: 애드센스 연결 정보를 담는 표
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE IF NOT EXISTS "adsense_connection" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"refresh_token" varchar,
  	"connected_as" varchar,
  	"account" varchar,
  	"connected_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE IF EXISTS "adsense_connection" CASCADE;`)
}
