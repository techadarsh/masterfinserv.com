import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "document_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lead_id" numeric NOT NULL,
  	"ref" varchar NOT NULL,
  	"secret_hash" varchar NOT NULL,
  	"secret_enc" varchar NOT NULL,
  	"work" varchar NOT NULL,
  	"papers" jsonb NOT NULL,
  	"asked" jsonb NOT NULL,
  	"note_enc" varchar,
  	"state" varchar DEFAULT 'open' NOT NULL,
  	"round" numeric DEFAULT 1 NOT NULL,
  	"tries" numeric DEFAULT 0 NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"draft_enc" varchar,
  	"details_enc" varchar,
  	"submitted_at" timestamp(3) with time zone,
  	"first_data_at" timestamp(3) with time zone,
  	"active_at" timestamp(3) with time zone NOT NULL,
  	"finished_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "document_files" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"request_id" numeric NOT NULL,
  	"upload_key" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"type" varchar NOT NULL,
  	"kind" varchar NOT NULL,
  	"size" numeric NOT NULL,
  	"round" numeric NOT NULL,
  	"sent" boolean DEFAULT false NOT NULL,
  	"replaces" numeric,
  	"key_enc" varchar NOT NULL,
  	"name_enc" varchar,
  	"password_enc" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "document_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lead_id" numeric NOT NULL,
  	"ref" varchar NOT NULL,
  	"secret_hash" varchar NOT NULL,
  	"secret_enc" varchar NOT NULL,
  	"code_enc" varchar NOT NULL,
  	"lender" varchar NOT NULL,
  	"state" varchar DEFAULT 'on' NOT NULL,
  	"tries" numeric DEFAULT 0 NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"max_downloads" numeric,
  	"downloads" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "document_sessions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"token_hash" varchar NOT NULL,
  	"kind" varchar NOT NULL,
  	"target_id" numeric NOT NULL,
  	"login_id" varchar,
  	"person_enc" varchar,
  	"bank" varchar,
  	"started_at" timestamp(3) with time zone NOT NULL,
  	"seen_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "document_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lead_id" numeric,
  	"at" timestamp(3) with time zone NOT NULL,
  	"event" varchar NOT NULL,
  	"actor" varchar NOT NULL,
  	"user_id" numeric,
  	"uid" varchar NOT NULL,
  	"person_enc" varchar,
  	"bank" varchar,
  	"ref" varchar,
  	"file_type" varchar,
  	"detail" varchar,
  	"ip" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "authenticators" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" numeric NOT NULL,
  	"secret_enc" varchar,
  	"pending_enc" varchar,
  	"last_step" numeric DEFAULT 0 NOT NULL,
  	"recovery_enc" varchar,
  	"setup_enc" varchar,
  	"setup_until" timestamp(3) with time zone,
  	"tries" numeric DEFAULT 0 NOT NULL,
  	"locked_until" timestamp(3) with time zone,
  	"confirmed_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "document_settings_salaried" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"file_name" varchar NOT NULL,
  	"help" varchar,
  	"help_url" varchar,
  	"required" boolean DEFAULT true,
  	"min" numeric DEFAULT 1 NOT NULL,
  	"max" numeric DEFAULT 1 NOT NULL
  );
  
  CREATE TABLE "document_settings_business" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"file_name" varchar NOT NULL,
  	"help" varchar,
  	"help_url" varchar,
  	"required" boolean DEFAULT true,
  	"min" numeric DEFAULT 1 NOT NULL,
  	"max" numeric DEFAULT 1 NOT NULL
  );
  
  CREATE TABLE "document_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_days" numeric DEFAULT 7 NOT NULL,
  	"lender_days" numeric DEFAULT 7 NOT NULL,
  	"max_downloads" numeric,
  	"max_file_mb" numeric DEFAULT 10 NOT NULL,
  	"consent_text" varchar DEFAULT 'I give Master FinServ these details and documents for my loan application. Master FinServ may share them with the banks and lenders it applies to for me. The documents are mine and the details are true. I have read the Privacy Policy. I can take this permission back at any time by calling or writing to Master FinServ, and my documents will then be deleted.' NOT NULL,
  	"keep_after_finish" numeric DEFAULT 90 NOT NULL,
  	"keep_at_most" numeric DEFAULT 180 NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "document_settings_salaried" ADD CONSTRAINT "document_settings_salaried_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."document_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "document_settings_business" ADD CONSTRAINT "document_settings_business_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."document_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "document_requests_lead_id_idx" ON "document_requests" USING btree ("lead_id");
  CREATE UNIQUE INDEX "document_requests_ref_idx" ON "document_requests" USING btree ("ref");
  CREATE UNIQUE INDEX "document_requests_secret_hash_idx" ON "document_requests" USING btree ("secret_hash");
  CREATE INDEX "document_requests_first_data_at_idx" ON "document_requests" USING btree ("first_data_at");
  CREATE INDEX "document_requests_active_at_idx" ON "document_requests" USING btree ("active_at");
  CREATE INDEX "document_requests_finished_at_idx" ON "document_requests" USING btree ("finished_at");
  CREATE INDEX "document_requests_updated_at_idx" ON "document_requests" USING btree ("updated_at");
  CREATE INDEX "document_requests_created_at_idx" ON "document_requests" USING btree ("created_at");
  CREATE INDEX "document_files_request_id_idx" ON "document_files" USING btree ("request_id");
  CREATE UNIQUE INDEX "document_files_upload_key_idx" ON "document_files" USING btree ("upload_key");
  CREATE UNIQUE INDEX "document_files_name_idx" ON "document_files" USING btree ("name");
  CREATE INDEX "document_files_updated_at_idx" ON "document_files" USING btree ("updated_at");
  CREATE INDEX "document_files_created_at_idx" ON "document_files" USING btree ("created_at");
  CREATE INDEX "document_links_lead_id_idx" ON "document_links" USING btree ("lead_id");
  CREATE UNIQUE INDEX "document_links_ref_idx" ON "document_links" USING btree ("ref");
  CREATE UNIQUE INDEX "document_links_secret_hash_idx" ON "document_links" USING btree ("secret_hash");
  CREATE INDEX "document_links_updated_at_idx" ON "document_links" USING btree ("updated_at");
  CREATE INDEX "document_links_created_at_idx" ON "document_links" USING btree ("created_at");
  CREATE UNIQUE INDEX "document_sessions_token_hash_idx" ON "document_sessions" USING btree ("token_hash");
  CREATE INDEX "document_sessions_target_id_idx" ON "document_sessions" USING btree ("target_id");
  CREATE INDEX "document_sessions_seen_at_idx" ON "document_sessions" USING btree ("seen_at");
  CREATE INDEX "document_sessions_updated_at_idx" ON "document_sessions" USING btree ("updated_at");
  CREATE INDEX "document_sessions_created_at_idx" ON "document_sessions" USING btree ("created_at");
  CREATE INDEX "document_log_lead_id_idx" ON "document_log" USING btree ("lead_id");
  CREATE INDEX "document_log_at_idx" ON "document_log" USING btree ("at");
  CREATE UNIQUE INDEX "document_log_uid_idx" ON "document_log" USING btree ("uid");
  CREATE INDEX "document_log_updated_at_idx" ON "document_log" USING btree ("updated_at");
  CREATE INDEX "document_log_created_at_idx" ON "document_log" USING btree ("created_at");
  CREATE UNIQUE INDEX "authenticators_user_id_idx" ON "authenticators" USING btree ("user_id");
  CREATE INDEX "authenticators_updated_at_idx" ON "authenticators" USING btree ("updated_at");
  CREATE INDEX "authenticators_created_at_idx" ON "authenticators" USING btree ("created_at");
  CREATE INDEX "document_settings_salaried_order_idx" ON "document_settings_salaried" USING btree ("_order");
  CREATE INDEX "document_settings_salaried_parent_id_idx" ON "document_settings_salaried" USING btree ("_parent_id");
  CREATE INDEX "document_settings_business_order_idx" ON "document_settings_business" USING btree ("_order");
  CREATE INDEX "document_settings_business_parent_id_idx" ON "document_settings_business" USING btree ("_parent_id");

  -- The log is append-only. Personal details may be taken out of a line, never changed, and a line may go only when it
  -- is old. The one exception is sealing the same name again with a new key (documents.reseal).
  CREATE FUNCTION "document_log_guard"() RETURNS trigger LANGUAGE plpgsql AS $guard$
  BEGIN
    IF TG_OP = 'TRUNCATE' THEN RAISE EXCEPTION 'document_log is append-only'; END IF;
    IF TG_OP = 'DELETE' THEN
      IF OLD.at > now() - interval '23 months' THEN RAISE EXCEPTION 'document_log is append-only'; END IF;
      RETURN OLD;
    END IF;
    IF (NEW.id, NEW.lead_id, NEW.at, NEW.event, NEW.actor, NEW.user_id, NEW.uid, NEW.bank, NEW.ref, NEW.file_type, NEW.detail)
       IS DISTINCT FROM
       (OLD.id, OLD.lead_id, OLD.at, OLD.event, OLD.actor, OLD.user_id, OLD.uid, OLD.bank, OLD.ref, OLD.file_type, OLD.detail)
      OR (NEW.ip IS NOT NULL AND NEW.ip IS DISTINCT FROM OLD.ip)
      OR (NEW.person_enc IS NOT NULL AND NEW.person_enc IS DISTINCT FROM OLD.person_enc
          AND (OLD.person_enc IS NULL OR current_setting('documents.reseal', true) IS DISTINCT FROM 'on'))
    THEN RAISE EXCEPTION 'document_log is append-only'; END IF;
    RETURN NEW;
  END $guard$;
  CREATE TRIGGER "document_log_guard_rows" BEFORE UPDATE OR DELETE ON "document_log" FOR EACH ROW EXECUTE FUNCTION "document_log_guard"();
  CREATE TRIGGER "document_log_guard_table" BEFORE TRUNCATE ON "document_log" FOR EACH STATEMENT EXECUTE FUNCTION "document_log_guard"();`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "document_requests" CASCADE;
  DROP TABLE "document_files" CASCADE;
  DROP TABLE "document_links" CASCADE;
  DROP TABLE "document_sessions" CASCADE;
  DROP TABLE "document_log" CASCADE;
  DROP TABLE "authenticators" CASCADE;
  DROP TABLE "document_settings_salaried" CASCADE;
  DROP TABLE "document_settings_business" CASCADE;
  DROP TABLE "document_settings" CASCADE;
  DROP FUNCTION "document_log_guard"();`)
}
