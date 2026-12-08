CREATE INDEX "files_name_idx" ON "files" USING btree ("name");--> statement-breakpoint
CREATE INDEX "files_owner_deleted_created_idx" ON "files" USING btree ("owner_id","is_deleted","created_at");--> statement-breakpoint
CREATE INDEX "folders_name_idx" ON "folders" USING btree ("name");