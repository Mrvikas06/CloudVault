CREATE TYPE "public"."share_permission" AS ENUM('viewer');--> statement-breakpoint
CREATE TYPE "public"."share_resource_type" AS ENUM('file', 'folder');--> statement-breakpoint
CREATE TABLE "shares" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"resource_type" "share_resource_type" NOT NULL,
	"file_id" uuid,
	"folder_id" uuid,
	"token_hash" text NOT NULL,
	"token_prefix" varchar(16) NOT NULL,
	"permission" "share_permission" DEFAULT 'viewer' NOT NULL,
	"password_hash" text,
	"expires_at" timestamp with time zone,
	"max_accesses" integer,
	"access_count" integer DEFAULT 0 NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shares_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_folder_id_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."folders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shares_owner_id_idx" ON "shares" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "shares_file_id_idx" ON "shares" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "shares_folder_id_idx" ON "shares" USING btree ("folder_id");