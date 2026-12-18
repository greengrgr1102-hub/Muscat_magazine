import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 아티클 언어(한국어·일본어·영어)와 「원문」 연결: 번역 글은 원문 글 위 KR/JP 버튼으로 열려요
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$ BEGIN
    CREATE TYPE "public"."enum_articles_lang" AS ENUM('ko', 'ja', 'en');
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum__articles_v_version_lang" AS ENUM('ko', 'ja', 'en');
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "lang" "enum_articles_lang" DEFAULT 'ko';
  ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "translation_of_id" integer;
  ALTER TABLE "_articles_v" ADD COLUMN IF NOT EXISTS "version_lang" "enum__articles_v_version_lang" DEFAULT 'ko';
  ALTER TABLE "_articles_v" ADD COLUMN IF NOT EXISTS "version_translation_of_id" integer;
  DO $$ BEGIN
    ALTER TABLE "articles" ADD CONSTRAINT "articles_translation_of_id_articles_id_fk" FOREIGN KEY ("translation_of_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "_articles_v" ADD CONSTRAINT "_articles_v_version_translation_of_id_articles_id_fk" FOREIGN KEY ("version_translation_of_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  CREATE INDEX IF NOT EXISTS "articles_translation_of_idx" ON "articles" USING btree ("translation_of_id");
  CREATE INDEX IF NOT EXISTS "_articles_v_version_version_translation_of_idx" ON "_articles_v" USING btree ("version_translation_of_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "articles" DROP CONSTRAINT IF EXISTS "articles_translation_of_id_articles_id_fk";
  ALTER TABLE "_articles_v" DROP CONSTRAINT IF EXISTS "_articles_v_version_translation_of_id_articles_id_fk";
  DROP INDEX IF EXISTS "articles_translation_of_idx";
  DROP INDEX IF EXISTS "_articles_v_version_version_translation_of_idx";
  ALTER TABLE "articles" DROP COLUMN IF EXISTS "translation_of_id";
  ALTER TABLE "articles" DROP COLUMN IF EXISTS "lang";
  ALTER TABLE "_articles_v" DROP COLUMN IF EXISTS "version_translation_of_id";
  ALTER TABLE "_articles_v" DROP COLUMN IF EXISTS "version_lang";
  DROP TYPE IF EXISTS "public"."enum_articles_lang";
  DROP TYPE IF EXISTS "public"."enum__articles_v_version_lang";`)
}
