ALTER TABLE "curator_pitches" ADD COLUMN "outcome" text;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "kind" text DEFAULT 'marketing' NOT NULL;--> statement-breakpoint
ALTER TABLE "packages" ADD CONSTRAINT "packages_kind_check" CHECK ("kind" IN ('marketing', 'outreach'));--> statement-breakpoint
ALTER TABLE "curator_pitches" ADD CONSTRAINT "curator_pitches_outcome_check" CHECK ("outcome" IS NULL OR "outcome" IN ('replied', 'added', 'declined'));
