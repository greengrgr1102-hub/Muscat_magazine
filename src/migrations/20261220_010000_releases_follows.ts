import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// 아티스트 스튜디오 — 발매(밴드캠프 방식) · 내 컬렉션 · 팔로우, 회원 「팔로워 목록에서 이름 숨기기」
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$ BEGIN
    CREATE TYPE "public"."enum_releases_kind" AS ENUM('single', 'ep', 'album', 'demo');
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_releases_status" AS ENUM('draft', 'published');
  EXCEPTION WHEN duplicate_object THEN null; END $$;

  CREATE TABLE IF NOT EXISTS "releases" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"artist_id" integer NOT NULL,
  	"author_id" integer,
  	"title" varchar NOT NULL,
  	"kind" "enum_releases_kind" DEFAULT 'single' NOT NULL,
  	"release_date" timestamp(3) with time zone,
  	"cover_id" integer,
  	"about" varchar,
  	"price" numeric DEFAULT 0 NOT NULL,
  	"track_price" numeric,
  	"status" "enum_releases_status" DEFAULT 'draft' NOT NULL,
  	"rights" boolean DEFAULT false,
  	"plays" numeric DEFAULT 0,
  	"hidden" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  CREATE TABLE IF NOT EXISTS "releases_tracks" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"duration" numeric,
  	"mp3" varchar,
  	"wav" varchar,
  	"lyrics" varchar
  );
  CREATE TABLE IF NOT EXISTS "collection_items" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"release_id" integer NOT NULL,
  	"paid" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  CREATE TABLE IF NOT EXISTS "follows" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"artist_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "hide_name" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "releases_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "collection_items_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "follows_id" integer;

  DO $$ BEGIN
    ALTER TABLE "releases" ADD CONSTRAINT "releases_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "releases" ADD CONSTRAINT "releases_author_id_members_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "releases" ADD CONSTRAINT "releases_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "releases_tracks" ADD CONSTRAINT "releases_tracks_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."releases"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_release_id_releases_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."releases"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "follows" ADD CONSTRAINT "follows_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "follows" ADD CONSTRAINT "follows_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_releases_fk" FOREIGN KEY ("releases_id") REFERENCES "public"."releases"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_collection_items_fk" FOREIGN KEY ("collection_items_id") REFERENCES "public"."collection_items"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_follows_fk" FOREIGN KEY ("follows_id") REFERENCES "public"."follows"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null; END $$;

  CREATE INDEX IF NOT EXISTS "releases_artist_idx" ON "releases" USING btree ("artist_id");
  CREATE INDEX IF NOT EXISTS "releases_author_idx" ON "releases" USING btree ("author_id");
  CREATE INDEX IF NOT EXISTS "releases_cover_idx" ON "releases" USING btree ("cover_id");
  CREATE INDEX IF NOT EXISTS "releases_updated_at_idx" ON "releases" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "releases_created_at_idx" ON "releases" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "releases_tracks_order_idx" ON "releases_tracks" USING btree ("_order");
  CREATE INDEX IF NOT EXISTS "releases_tracks_parent_id_idx" ON "releases_tracks" USING btree ("_parent_id");
  CREATE INDEX IF NOT EXISTS "collection_items_member_idx" ON "collection_items" USING btree ("member_id");
  CREATE INDEX IF NOT EXISTS "collection_items_release_idx" ON "collection_items" USING btree ("release_id");
  CREATE INDEX IF NOT EXISTS "collection_items_updated_at_idx" ON "collection_items" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "collection_items_created_at_idx" ON "collection_items" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "follows_member_idx" ON "follows" USING btree ("member_id");
  CREATE INDEX IF NOT EXISTS "follows_artist_idx" ON "follows" USING btree ("artist_id");
  CREATE INDEX IF NOT EXISTS "follows_updated_at_idx" ON "follows" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "follows_created_at_idx" ON "follows" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_releases_id_idx" ON "payload_locked_documents_rels" USING btree ("releases_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_collection_items_id_idx" ON "payload_locked_documents_rels" USING btree ("collection_items_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_follows_id_idx" ON "payload_locked_documents_rels" USING btree ("follows_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "releases_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "collection_items_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "follows_id";
  ALTER TABLE "members" DROP COLUMN IF EXISTS "hide_name";
  DROP TABLE IF EXISTS "collection_items" CASCADE;
  DROP TABLE IF EXISTS "follows" CASCADE;
  DROP TABLE IF EXISTS "releases_tracks" CASCADE;
  DROP TABLE IF EXISTS "releases" CASCADE;
  DROP TYPE IF EXISTS "public"."enum_releases_kind";
  DROP TYPE IF EXISTS "public"."enum_releases_status";`)
}
