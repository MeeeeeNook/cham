CREATE TABLE "cham"."payments" (
	"id" text PRIMARY KEY NOT NULL,
	"amount" integer NOT NULL,
	"content" text NOT NULL,
	"reference" text DEFAULT '' NOT NULL,
	"bank" text DEFAULT '' NOT NULL,
	"subscription_id" uuid,
	"result" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cham"."recognitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"guesses" jsonb NOT NULL,
	"chosen" text NOT NULL,
	"craft" text NOT NULL,
	"image_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cham"."village_managers" (
	"village_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "village_managers_village_id_user_id_pk" PRIMARY KEY("village_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "cham"."images" ALTER COLUMN "bytes" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."artisans" ADD COLUMN "title_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."artisans" ADD COLUMN "bio_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "story_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "materials_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "technique_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "pattern" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "pattern_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "source" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "source_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "ocop" smallint;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "dimensions_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "care_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "steps_en" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "review_note" text;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "submitted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cham"."subscriptions" ADD COLUMN "gift" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."villages" ADD COLUMN "about_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "about_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."payments" ADD CONSTRAINT "payments_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "cham"."subscriptions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."recognitions" ADD CONSTRAINT "recognitions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "cham"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."recognitions" ADD CONSTRAINT "recognitions_image_id_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "cham"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."village_managers" ADD CONSTRAINT "village_managers_village_id_villages_id_fk" FOREIGN KEY ("village_id") REFERENCES "cham"."villages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."village_managers" ADD CONSTRAINT "village_managers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "cham"."users"("id") ON DELETE cascade ON UPDATE no action;