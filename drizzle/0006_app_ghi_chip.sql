CREATE TABLE "cham"."nfc_writers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" uuid NOT NULL,
	"code" text,
	"token" text,
	"device" text DEFAULT '' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "nfc_writers_code_unique" UNIQUE("code"),
	CONSTRAINT "nfc_writers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "cham"."nfc_tags" ADD COLUMN "written_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cham"."nfc_tags" ADD COLUMN "written_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."nfc_writers" ADD CONSTRAINT "nfc_writers_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "cham"."users"("id") ON DELETE cascade ON UPDATE no action;