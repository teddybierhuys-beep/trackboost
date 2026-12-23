ALTER TABLE "curator_pitches" ADD COLUMN "outbox_id" uuid;--> statement-breakpoint
ALTER TABLE "curator_pitches" ADD COLUMN "reply_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "curator_pitches" ADD COLUMN "reply_snippet" text;--> statement-breakpoint
ALTER TABLE "curator_pitches" ADD COLUMN "reply_mentions_added" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "delivery_status" text;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "delivery_at" timestamp with time zone;