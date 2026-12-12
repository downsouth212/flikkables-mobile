CREATE TABLE IF NOT EXISTS "api"."card_likes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"liker_id" text NOT NULL,
	"owner_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "api"."chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_user_id" text NOT NULL,
	"to_user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "api"."profiles" ADD COLUMN "chat_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "api"."profiles" ADD COLUMN "chat_muted_ids" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "card_likes_pair_idx" ON "api"."card_likes" USING btree ("liker_id","owner_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "card_likes_owner_idx" ON "api"."card_likes" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_messages_to_idx" ON "api"."chat_messages" USING btree ("to_user_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_messages_from_idx" ON "api"."chat_messages" USING btree ("from_user_id","created_at");