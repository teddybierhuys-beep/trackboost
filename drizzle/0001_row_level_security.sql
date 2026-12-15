-- Row Level Security (defense in depth).
--
-- TrackBoost reads and writes data only from the server, through one database
-- connection that owns these tables. Authorization (who may see which artist,
-- campaign or order) is enforced in src/lib/*.ts and covered by tests.
--
-- On Supabase, the public "anon" and "authenticated" roles can reach tables
-- through the auto-generated REST API with the public anon key. Enabling RLS
-- with no policies for those roles means they can read or change NOTHING, so
-- customer data cannot leak through that API even if the anon key is exposed.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users','artist_profiles','sessions','auth_tokens','packages','files','campaigns',
    'campaign_updates','campaign_metrics','orders','payments','payment_events',
    'contact_messages','site_content','email_outbox','rate_limits'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON TABLE %I FROM anon', t);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON TABLE %I FROM authenticated', t);
    END IF;
  END LOOP;
END $$;
--> statement-breakpoint
-- Keep updated_at honest even when rows are changed outside the app.
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','artist_profiles','packages','campaigns','orders','payments'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_updated_at', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t || '_updated_at', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- Basic integrity rules the app also validates.
ALTER TABLE campaigns ADD CONSTRAINT campaigns_progress_range CHECK (progress BETWEEN 0 AND 100);
--> statement-breakpoint
ALTER TABLE campaigns ADD CONSTRAINT campaigns_dates_order CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date);
--> statement-breakpoint
ALTER TABLE packages ADD CONSTRAINT packages_price_positive CHECK (price_cents >= 0);
--> statement-breakpoint
ALTER TABLE campaign_metrics ADD CONSTRAINT metrics_non_negative CHECK (
  coalesce(impressions,0) >= 0 AND coalesce(clicks,0) >= 0 AND coalesce(ad_spend_cents,0) >= 0 AND coalesce(spotify_profile_visits,0) >= 0
);
--> statement-breakpoint
ALTER TABLE campaign_metrics ADD CONSTRAINT metrics_period_order CHECK (period_end >= period_start);
--> statement-breakpoint
ALTER TABLE files ADD CONSTRAINT files_size_limit CHECK (size_bytes <= 10485760);
