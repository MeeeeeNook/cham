CREATE TABLE "cham"."article_read_windows" (
	"post_id" uuid NOT NULL,
	"digest" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "article_read_windows_post_id_digest_pk" PRIMARY KEY("post_id","digest")
);
--> statement-breakpoint
ALTER TABLE "cham"."posts" ADD COLUMN "qualified_engaged_views" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."posts" ADD COLUMN "engagement_since" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."article_read_windows" ADD CONSTRAINT "article_read_windows_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "cham"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "article_read_windows_expiry" ON "cham"."article_read_windows" USING btree ("expires_at");