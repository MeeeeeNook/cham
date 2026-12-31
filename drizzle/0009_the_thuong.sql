ALTER TABLE "cham"."passports" ADD COLUMN "plain_uid" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."passports" ADD COLUMN "plain_at" timestamp with time zone;