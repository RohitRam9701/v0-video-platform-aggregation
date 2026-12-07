ALTER TABLE "profiles" ADD COLUMN "adult_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "adult_pin_hash" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "adult_failed_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "adult_locked_until" timestamp;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "adult_birth_date" text;