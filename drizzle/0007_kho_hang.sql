CREATE TABLE "cham"."stock_moves" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "cham"."stock_moves_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"workshop_id" uuid NOT NULL,
	"passport_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"why" text DEFAULT '' NOT NULL,
	"place" text DEFAULT '' NOT NULL,
	"user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cham"."nfc_writers" ADD COLUMN "workshop_id" uuid;--> statement-breakpoint
ALTER TABLE "cham"."passports" ADD COLUMN "place" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."passports" ADD COLUMN "out_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cham"."passports" ADD COLUMN "out_why" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cham"."passports" ADD COLUMN "seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cham"."stock_moves" ADD CONSTRAINT "stock_moves_workshop_id_workshops_id_fk" FOREIGN KEY ("workshop_id") REFERENCES "cham"."workshops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."stock_moves" ADD CONSTRAINT "stock_moves_passport_id_passports_id_fk" FOREIGN KEY ("passport_id") REFERENCES "cham"."passports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cham"."stock_moves" ADD CONSTRAINT "stock_moves_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "cham"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "moves_workshop" ON "cham"."stock_moves" USING btree ("workshop_id","created_at");--> statement-breakpoint
CREATE INDEX "moves_passport" ON "cham"."stock_moves" USING btree ("passport_id","id");--> statement-breakpoint
ALTER TABLE "cham"."nfc_writers" ADD CONSTRAINT "nfc_writers_workshop_id_workshops_id_fk" FOREIGN KEY ("workshop_id") REFERENCES "cham"."workshops"("id") ON DELETE cascade ON UPDATE no action;