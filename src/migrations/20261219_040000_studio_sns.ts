import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 스튜디오 본인 확인을 메일 → 공식 SNS(인증 코드 DM)로
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "studio_requests" ADD COLUMN IF NOT EXISTS "sns_url" varchar;
  UPDATE "studio_requests" SET "sns_url" = '' WHERE "sns_url" IS NULL;
  ALTER TABLE "studio_requests" ALTER COLUMN "sns_url" SET NOT NULL;
  ALTER TABLE "studio_requests" ADD COLUMN IF NOT EXISTS "verify_code" varchar;
  ALTER TABLE "studio_requests" ALTER COLUMN "contact_email" DROP NOT NULL;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "studio_requests" DROP COLUMN IF EXISTS "sns_url";
  ALTER TABLE "studio_requests" DROP COLUMN IF EXISTS "verify_code";`)
}
