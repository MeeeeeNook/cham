CREATE TABLE "cham"."image_thumbnails" (
	"image_id" uuid PRIMARY KEY NOT NULL,
	"bytes" "bytea" NOT NULL,
	"source_hash" text NOT NULL,
	"etag" text NOT NULL,
	"width" smallint NOT NULL,
	"height" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cham"."image_thumbnails" ADD CONSTRAINT "image_thumbnails_image_id_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "cham"."images"("id") ON DELETE cascade ON UPDATE no action;