CREATE TABLE "cham"."guest_reply_mail" (
	"inquiry_id" uuid PRIMARY KEY NOT NULL,
	"lang" text NOT NULL,
	"address_hash" text NOT NULL,
	"verify_hash" text,
	"stop_hash" text NOT NULL,
	"read_hash" text,
	"expires_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	"stopped_at" timestamp with time zone,
	"claimed_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"read_expires_at" timestamp with time zone,
	CONSTRAINT "guest_reply_mail_verify_hash_unique" UNIQUE("verify_hash"),
	CONSTRAINT "guest_reply_mail_stop_hash_unique" UNIQUE("stop_hash"),
	CONSTRAINT "guest_reply_mail_read_hash_unique" UNIQUE("read_hash")
);
--> statement-breakpoint
ALTER TABLE "cham"."guest_reply_mail" ADD CONSTRAINT "guest_reply_mail_inquiry_id_inquiries_id_fk" FOREIGN KEY ("inquiry_id") REFERENCES "cham"."inquiries"("id") ON DELETE cascade ON UPDATE no action;