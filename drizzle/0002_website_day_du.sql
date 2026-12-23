CREATE TABLE "cham"."claim_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"passport_id" uuid NOT NULL,
	"workshop_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"image_id" uuid,
	"status" text DEFAULT 'open' NOT NULL,
	"answer" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "cham"."comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"body" text NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cham"."follows" (
	"user_id" uuid NOT NULL,
	"workshop_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "follows_user_id_workshop_id_pk" PRIMARY KEY("user_id","workshop_id")
);
--> statement-breakpoint
CREATE TABLE "cham"."inquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workshop_id" uuid NOT NULL,
	"product_id" uuid,
	"user_id" uuid,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"message" text NOT NULL,
	"visit_on" date,
	"people" integer,
	"reply" text DEFAULT '' NOT NULL,
	"shown" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "cham"."posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"kind" text NOT NULL,
	"author_id" uuid,
	"workshop_id" uuid,
	"village_id" uuid,
	"craft" text DEFAULT '' NOT NULL,
	"title" text NOT NULL,
	"title_en" text DEFAULT '' NOT NULL,
	"excerpt" text DEFAULT '' NOT NULL,
	"excerpt_en" text DEFAULT '' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"body_en" text DEFAULT '' NOT NULL,
	"cover_id" uuid,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"review_note" text,
	"featured" boolean DEFAULT false NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	"demo" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "posts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "cham"."reactions" (
	"post_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reactions_post_id_user_id_kind_pk" PRIMARY KEY("post_id","user_id","kind")
);
--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "slug" text;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "origin" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "origin_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "usage" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "usage_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."transfers" ADD COLUMN "kind" text DEFAULT 'gift' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."users" ADD COLUMN "guest" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "tagline" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "tagline_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "heritage" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "heritage_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "gallery" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "timeline" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "hours" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "hours_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "website" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "facebook" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "visits" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "visit_note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."workshops" ADD COLUMN "visit_note_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."claim_requests" ADD CONSTRAINT "claim_requests_passport_id_passports_id_fk" FOREIGN KEY ("passport_id") REFERENCES "cham"."passports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."claim_requests" ADD CONSTRAINT "claim_requests_workshop_id_workshops_id_fk" FOREIGN KEY ("workshop_id") REFERENCES "cham"."workshops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."claim_requests" ADD CONSTRAINT "claim_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "cham"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."claim_requests" ADD CONSTRAINT "claim_requests_image_id_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "cham"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."comments" ADD CONSTRAINT "comments_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "cham"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."comments" ADD CONSTRAINT "comments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "cham"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."follows" ADD CONSTRAINT "follows_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "cham"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."follows" ADD CONSTRAINT "follows_workshop_id_workshops_id_fk" FOREIGN KEY ("workshop_id") REFERENCES "cham"."workshops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."inquiries" ADD CONSTRAINT "inquiries_workshop_id_workshops_id_fk" FOREIGN KEY ("workshop_id") REFERENCES "cham"."workshops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."inquiries" ADD CONSTRAINT "inquiries_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "cham"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."inquiries" ADD CONSTRAINT "inquiries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "cham"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."posts" ADD CONSTRAINT "posts_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "cham"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."posts" ADD CONSTRAINT "posts_workshop_id_workshops_id_fk" FOREIGN KEY ("workshop_id") REFERENCES "cham"."workshops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."posts" ADD CONSTRAINT "posts_village_id_villages_id_fk" FOREIGN KEY ("village_id") REFERENCES "cham"."villages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."posts" ADD CONSTRAINT "posts_cover_id_images_id_fk" FOREIGN KEY ("cover_id") REFERENCES "cham"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."reactions" ADD CONSTRAINT "reactions_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "cham"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."reactions" ADD CONSTRAINT "reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "cham"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "claim_requests_workshop" ON "cham"."claim_requests" USING btree ("workshop_id","status");--> statement-breakpoint
CREATE INDEX "comments_post" ON "cham"."comments" USING btree ("post_id","created_at");--> statement-breakpoint
CREATE INDEX "inquiries_workshop" ON "cham"."inquiries" USING btree ("workshop_id","status","created_at");--> statement-breakpoint
CREATE INDEX "inquiries_product" ON "cham"."inquiries" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "posts_status" ON "cham"."posts" USING btree ("status","kind","published_at");--> statement-breakpoint
CREATE INDEX "posts_author" ON "cham"."posts" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "posts_workshop" ON "cham"."posts" USING btree ("workshop_id");--> statement-breakpoint
ALTER TABLE "cham"."products" ADD CONSTRAINT "products_slug_unique" UNIQUE("slug");