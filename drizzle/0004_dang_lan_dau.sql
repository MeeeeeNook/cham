ALTER TABLE "cham"."comments" ADD COLUMN "image_id" uuid;--> statement-breakpoint
ALTER TABLE "cham"."products" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cham"."comments" ADD CONSTRAINT "comments_image_id_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "cham"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
UPDATE "cham"."products" SET "published_at" = "updated_at" WHERE "status" IN ('active', 'archived');
