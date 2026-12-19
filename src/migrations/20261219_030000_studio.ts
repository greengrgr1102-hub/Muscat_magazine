import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 아티스트 스튜디오 1차 — 스튜디오 신청 · 소식 · 팬레터, 회원 → 주인인 아티스트 페이지
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$ BEGIN
    CREATE TYPE "public"."enum_studio_requests_status" AS ENUM('pending', 'approved', 'rejected');
  EXCEPTION WHEN duplicate_object THEN null; END $$;

  CREATE TABLE IF NOT EXISTS "studio_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_studio_requests_status" DEFAULT 'pending' NOT NULL,
  	"verified" boolean DEFAULT false,
  	"member_id" integer,
  	"artist_id" integer NOT NULL,
  	"contact_email" varchar NOT NULL,
  	"note" varchar,
  	"reject_reason" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE IF NOT EXISTS "artist_posts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"artist_id" integer NOT NULL,
  	"author_id" integer,
  	"body" varchar NOT NULL,
  	"hidden" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE IF NOT EXISTS "artist_posts_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );

  CREATE TABLE IF NOT EXISTS "fan_letters" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"artist_id" integer NOT NULL,
  	"member_id" integer,
  	"from_name" varchar,
  	"body" varchar NOT NULL,
  	"reply" varchar,
  	"replied_at" timestamp(3) with time zone,
  	"read_at" timestamp(3) with time zone,
  	"reply_seen" boolean DEFAULT false,
  	"reported" boolean DEFAULT false,
  	"blocked" boolean DEFAULT false,
  	"hidden" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "studio_artist_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "studio_requests_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "artist_posts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "fan_letters_id" integer;

  DO $$ BEGIN
    ALTER TABLE "studio_requests" ADD CONSTRAINT "studio_requests_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "studio_requests" ADD CONSTRAINT "studio_requests_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "artist_posts" ADD CONSTRAINT "artist_posts_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "artist_posts" ADD CONSTRAINT "artist_posts_author_id_members_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "artist_posts_rels" ADD CONSTRAINT "artist_posts_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."artist_posts"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "artist_posts_rels" ADD CONSTRAINT "artist_posts_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "fan_letters" ADD CONSTRAINT "fan_letters_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "fan_letters" ADD CONSTRAINT "fan_letters_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "members" ADD CONSTRAINT "members_studio_artist_id_artists_id_fk" FOREIGN KEY ("studio_artist_id") REFERENCES "public"."artists"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_studio_requests_fk" FOREIGN KEY ("studio_requests_id") REFERENCES "public"."studio_requests"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_artist_posts_fk" FOREIGN KEY ("artist_posts_id") REFERENCES "public"."artist_posts"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_fan_letters_fk" FOREIGN KEY ("fan_letters_id") REFERENCES "public"."fan_letters"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;

  CREATE INDEX IF NOT EXISTS "studio_requests_member_idx" ON "studio_requests" USING btree ("member_id");
  CREATE INDEX IF NOT EXISTS "studio_requests_artist_idx" ON "studio_requests" USING btree ("artist_id");
  CREATE INDEX IF NOT EXISTS "studio_requests_updated_at_idx" ON "studio_requests" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "studio_requests_created_at_idx" ON "studio_requests" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "artist_posts_artist_idx" ON "artist_posts" USING btree ("artist_id");
  CREATE INDEX IF NOT EXISTS "artist_posts_author_idx" ON "artist_posts" USING btree ("author_id");
  CREATE INDEX IF NOT EXISTS "artist_posts_updated_at_idx" ON "artist_posts" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "artist_posts_created_at_idx" ON "artist_posts" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "artist_posts_rels_order_idx" ON "artist_posts_rels" USING btree ("order");
  CREATE INDEX IF NOT EXISTS "artist_posts_rels_parent_idx" ON "artist_posts_rels" USING btree ("parent_id");
  CREATE INDEX IF NOT EXISTS "artist_posts_rels_path_idx" ON "artist_posts_rels" USING btree ("path");
  CREATE INDEX IF NOT EXISTS "artist_posts_rels_media_id_idx" ON "artist_posts_rels" USING btree ("media_id");
  CREATE INDEX IF NOT EXISTS "fan_letters_artist_idx" ON "fan_letters" USING btree ("artist_id");
  CREATE INDEX IF NOT EXISTS "fan_letters_member_idx" ON "fan_letters" USING btree ("member_id");
  CREATE INDEX IF NOT EXISTS "fan_letters_updated_at_idx" ON "fan_letters" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "fan_letters_created_at_idx" ON "fan_letters" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "members_studio_artist_idx" ON "members" USING btree ("studio_artist_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_studio_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("studio_requests_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_artist_posts_id_idx" ON "payload_locked_documents_rels" USING btree ("artist_posts_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_fan_letters_id_idx" ON "payload_locked_documents_rels" USING btree ("fan_letters_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "studio_requests_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "artist_posts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "fan_letters_id";
  ALTER TABLE "members" DROP COLUMN IF EXISTS "studio_artist_id";
  DROP TABLE IF EXISTS "artist_posts_rels" CASCADE;
  DROP TABLE IF EXISTS "artist_posts" CASCADE;
  DROP TABLE IF EXISTS "fan_letters" CASCADE;
  DROP TABLE IF EXISTS "studio_requests" CASCADE;
  DROP TYPE IF EXISTS "public"."enum_studio_requests_status";`)
}
