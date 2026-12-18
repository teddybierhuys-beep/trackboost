CREATE TYPE "public"."pitch_status" AS ENUM('draft', 'sending', 'sent', 'failed', 'skipped');--> statement-breakpoint
CREATE TABLE "curator_pitches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"curator_id" uuid NOT NULL,
	"track_id" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"selected" boolean DEFAULT true NOT NULL,
	"status" "pitch_status" DEFAULT 'draft' NOT NULL,
	"sent_at" timestamp with time zone,
	"sent_by" uuid,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "curators" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"playlist_name" text NOT NULL,
	"playlist_url" text NOT NULL,
	"submission_source" text NOT NULL,
	"genres" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"countries" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"followers" integer,
	"notes" text DEFAULT '' NOT NULL,
	"opted_out" boolean DEFAULT false NOT NULL,
	"opted_out_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "curator_pitches" ADD CONSTRAINT "curator_pitches_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curator_pitches" ADD CONSTRAINT "curator_pitches_curator_id_curators_id_fk" FOREIGN KEY ("curator_id") REFERENCES "public"."curators"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curator_pitches" ADD CONSTRAINT "curator_pitches_sent_by_users_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curators" ADD CONSTRAINT "curators_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "curator_pitches_curator_track_idx" ON "curator_pitches" USING btree ("curator_id","track_id");--> statement-breakpoint
CREATE INDEX "curator_pitches_campaign_idx" ON "curator_pitches" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "curator_pitches_sent_idx" ON "curator_pitches" USING btree ("sent_at");--> statement-breakpoint
CREATE UNIQUE INDEX "curators_email_idx" ON "curators" USING btree ("email");--> statement-breakpoint
-- Same protections as 0001: RLS with no policies, no access for Supabase API roles,
-- honest updated_at, and basic sanity checks.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['curators','curator_pitches'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON TABLE %I FROM anon', t);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON TABLE %I FROM authenticated', t);
    END IF;
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t || '_updated_at', t);
  END LOOP;
END $$;
--> statement-breakpoint
ALTER TABLE "curators" ADD CONSTRAINT "curators_email_lower" CHECK ("email" = lower("email"));--> statement-breakpoint
ALTER TABLE "curators" ADD CONSTRAINT "curators_followers_nonneg" CHECK ("followers" IS NULL OR "followers" >= 0);--> statement-breakpoint
ALTER TABLE "curator_pitches" ADD CONSTRAINT "curator_pitches_track_id" CHECK ("track_id" ~ '^[A-Za-z0-9]{22}$');
