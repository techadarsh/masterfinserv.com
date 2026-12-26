import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_leads_stage" AS ENUM('new', 'contacted', 'documents', 'submitted', 'approved', 'disbursed', 'closed');
  CREATE TYPE "public"."enum_leads_priority" AS ENUM('high', 'normal', 'low');
  CREATE TYPE "public"."enum_posts_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__posts_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_faqs_group" AS ENUM('general', 'process', 'fees', 'eligibility');
  CREATE TYPE "public"."enum_faqs_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__faqs_v_version_group" AS ENUM('general', 'process', 'fees', 'eligibility');
  CREATE TYPE "public"."enum__faqs_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_testimonials_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__testimonials_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_team_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__team_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_cities_tier" AS ENUM('1', '2', '3');
  CREATE TYPE "public"."enum_cities_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__cities_v_version_tier" AS ENUM('1', '2', '3');
  CREATE TYPE "public"."enum__cities_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_loan_products_icon" AS ENUM('personal-loan', 'business-loan', 'loan-against-property', 'doctor-loan', 'home-loan', 'car-loan', 'two-wheeler-loan', 'education-loan', 'gold-loan', 'balance-transfer', 'working-capital', 'machinery-loan', 'credit-card', 'other');
  CREATE TYPE "public"."enum_loan_products_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__loan_products_v_version_icon" AS ENUM('personal-loan', 'business-loan', 'loan-against-property', 'doctor-loan', 'home-loan', 'car-loan', 'two-wheeler-loan', 'education-loan', 'gold-loan', 'balance-transfer', 'working-capital', 'machinery-loan', 'credit-card', 'other');
  CREATE TYPE "public"."enum__loan_products_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_lenders_type" AS ENUM('bank', 'nbfc', 'hfc', 'sfb');
  CREATE TYPE "public"."enum_lenders_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__lenders_v_version_type" AS ENUM('bank', 'nbfc', 'hfc', 'sfb');
  CREATE TYPE "public"."enum__lenders_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_offers_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__offers_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'editor', 'staff');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "public"."enum_enquiry_form_steps_fields_type" AS ENUM('text', 'phone', 'email', 'number', 'amount', 'select', 'radio', 'textarea');
  CREATE TYPE "public"."enum_enquiry_form_steps_fields_maps_to" AS ENUM('none', 'name', 'phone', 'email', 'city', 'loanProduct', 'amount', 'employmentType', 'monthlyIncome', 'message');
  CREATE TYPE "public"."enum_enquiry_form_steps_fields_width" AS ENUM('full', 'half');
  CREATE TYPE "public"."enum_seo_settings_pages_path" AS ENUM('/loans', '/offers', '/lenders', '/calculators', '/calculators/emi', '/calculators/eligibility', '/calculators/balance-transfer', '/blog', '/locations', '/contact', '/apply', '/grievance-redressal');
  CREATE TABLE "leads_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"author" varchar,
  	"at" timestamp(3) with time zone
  );
  
  CREATE TABLE "leads_activity" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"by" varchar,
  	"at" timestamp(3) with time zone
  );
  
  CREATE TABLE "leads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"phone" varchar NOT NULL,
  	"email" varchar,
  	"city" varchar,
  	"loan_product_id" integer,
  	"amount" numeric,
  	"employment_type" varchar,
  	"monthly_income" numeric,
  	"message" varchar,
  	"answers" jsonb,
  	"lender_id" integer,
  	"disbursed_amount" numeric,
  	"disbursed_on" timestamp(3) with time zone,
  	"page_url" varchar,
  	"utm_source" varchar,
  	"utm_medium" varchar,
  	"utm_campaign" varchar,
  	"utm_term" varchar,
  	"utm_content" varchar,
  	"consent_text" varchar,
  	"consent_marketing" boolean,
  	"consent_marketing_text" varchar,
  	"consent_at" timestamp(3) with time zone,
  	"consent_ip" varchar,
  	"ip_hash" varchar,
  	"stage" "enum_leads_stage" DEFAULT 'new' NOT NULL,
  	"closed_reason" varchar,
  	"priority" "enum_leads_priority" DEFAULT 'normal',
  	"follow_up_at" timestamp(3) with time zone,
  	"assigned_to_id" integer,
  	"assigned_to_name" varchar,
  	"source" varchar DEFAULT 'Added by hand',
  	"last_enquiry_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "posts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"excerpt" varchar,
  	"cover_id" integer,
  	"content" jsonb,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_no_index" boolean DEFAULT false,
  	"slug" varchar,
  	"category_id" integer,
  	"author_id" integer,
  	"reviewer_id" integer,
  	"published_at" timestamp(3) with time zone,
  	"last_reviewed_at" timestamp(3) with time zone,
  	"related_product_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_posts_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "posts_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_posts_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_excerpt" varchar,
  	"version_cover_id" integer,
  	"version_content" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_no_index" boolean DEFAULT false,
  	"version_slug" varchar,
  	"version_category_id" integer,
  	"version_author_id" integer,
  	"version_reviewer_id" integer,
  	"version_published_at" timestamp(3) with time zone,
  	"version_last_reviewed_at" timestamp(3) with time zone,
  	"version_related_product_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__posts_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_posts_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_no_index" boolean DEFAULT false,
  	"slug" varchar,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "faqs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar,
  	"group" "enum_faqs_group" DEFAULT 'general',
  	"show_on_home" boolean DEFAULT false,
  	"slug" varchar,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_faqs_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_faqs_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_question" varchar,
  	"version_answer" varchar,
  	"version_group" "enum__faqs_v_version_group" DEFAULT 'general',
  	"version_show_on_home" boolean DEFAULT false,
  	"version_slug" varchar,
  	"version_order" numeric DEFAULT 100,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__faqs_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "testimonials" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"city" varchar,
  	"loan_product_id" integer,
  	"quote" varchar,
  	"photo_id" integer,
  	"video_url" varchar,
  	"consent_confirmed" boolean DEFAULT false,
  	"slug" varchar,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_testimonials_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_testimonials_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_name" varchar,
  	"version_city" varchar,
  	"version_loan_product_id" integer,
  	"version_quote" varchar,
  	"version_photo_id" integer,
  	"version_video_url" varchar,
  	"version_consent_confirmed" boolean DEFAULT false,
  	"version_slug" varchar,
  	"version_order" numeric DEFAULT 100,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__testimonials_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "team" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"role" varchar,
  	"photo_id" integer,
  	"bio" varchar,
  	"credentials" varchar,
  	"slug" varchar,
  	"show_on_about" boolean DEFAULT false,
  	"is_author" boolean DEFAULT false,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_team_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_team_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_name" varchar,
  	"version_role" varchar,
  	"version_photo_id" integer,
  	"version_bio" varchar,
  	"version_credentials" varchar,
  	"version_slug" varchar,
  	"version_show_on_about" boolean DEFAULT false,
  	"version_is_author" boolean DEFAULT false,
  	"version_order" numeric DEFAULT 100,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__team_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"content" jsonb,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_no_index" boolean DEFAULT false,
  	"slug" varchar,
  	"last_updated" timestamp(3) with time zone,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_content" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_no_index" boolean DEFAULT false,
  	"version_slug" varchar,
  	"version_last_updated" timestamp(3) with time zone,
  	"version_order" numeric DEFAULT 100,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "cities_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"q" varchar,
  	"a" varchar
  );
  
  CREATE TABLE "cities" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"state" varchar,
  	"tier" "enum_cities_tier" DEFAULT '2',
  	"has_page" boolean DEFAULT false,
  	"local_content" jsonb,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_no_index" boolean DEFAULT false,
  	"slug" varchar,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_cities_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_cities_v_version_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"q" varchar,
  	"a" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_cities_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_name" varchar,
  	"version_state" varchar,
  	"version_tier" "enum__cities_v_version_tier" DEFAULT '2',
  	"version_has_page" boolean DEFAULT false,
  	"version_local_content" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_no_index" boolean DEFAULT false,
  	"version_slug" varchar,
  	"version_order" numeric DEFAULT 100,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__cities_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_thumb_url" varchar,
  	"sizes_thumb_width" numeric,
  	"sizes_thumb_height" numeric,
  	"sizes_thumb_mime_type" varchar,
  	"sizes_thumb_filesize" numeric,
  	"sizes_thumb_filename" varchar,
  	"sizes_card_url" varchar,
  	"sizes_card_width" numeric,
  	"sizes_card_height" numeric,
  	"sizes_card_mime_type" varchar,
  	"sizes_card_filesize" numeric,
  	"sizes_card_filename" varchar,
  	"sizes_hero_url" varchar,
  	"sizes_hero_width" numeric,
  	"sizes_hero_height" numeric,
  	"sizes_hero_mime_type" varchar,
  	"sizes_hero_filesize" numeric,
  	"sizes_hero_filename" varchar,
  	"sizes_og_url" varchar,
  	"sizes_og_width" numeric,
  	"sizes_og_height" numeric,
  	"sizes_og_mime_type" varchar,
  	"sizes_og_filesize" numeric,
  	"sizes_og_filename" varchar
  );
  
  CREATE TABLE "loan_products_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"q" varchar,
  	"a" varchar
  );
  
  CREATE TABLE "loan_products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"short_description" varchar,
  	"intro" jsonb,
  	"rate_min" numeric,
  	"rate_max" numeric,
  	"rates_as_of" timestamp(3) with time zone,
  	"rate_note" varchar,
  	"amount_min" numeric,
  	"amount_max" numeric,
  	"tenure_min_months" numeric,
  	"tenure_max_months" numeric,
  	"typical_time" varchar,
  	"fees_note" varchar,
  	"calculator_defaults_amount" numeric,
  	"calculator_defaults_rate" numeric,
  	"calculator_defaults_months" numeric,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_no_index" boolean DEFAULT false,
  	"slug" varchar,
  	"icon" "enum_loan_products_icon" DEFAULT 'other',
  	"featured" boolean DEFAULT false,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_loan_products_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "loan_products_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "loan_products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"lenders_id" integer,
  	"loan_products_id" integer
  );
  
  CREATE TABLE "_loan_products_v_version_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"q" varchar,
  	"a" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_loan_products_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_name" varchar,
  	"version_short_description" varchar,
  	"version_intro" jsonb,
  	"version_rate_min" numeric,
  	"version_rate_max" numeric,
  	"version_rates_as_of" timestamp(3) with time zone,
  	"version_rate_note" varchar,
  	"version_amount_min" numeric,
  	"version_amount_max" numeric,
  	"version_tenure_min_months" numeric,
  	"version_tenure_max_months" numeric,
  	"version_typical_time" varchar,
  	"version_fees_note" varchar,
  	"version_calculator_defaults_amount" numeric,
  	"version_calculator_defaults_rate" numeric,
  	"version_calculator_defaults_months" numeric,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_no_index" boolean DEFAULT false,
  	"version_slug" varchar,
  	"version_icon" "enum__loan_products_v_version_icon" DEFAULT 'other',
  	"version_featured" boolean DEFAULT false,
  	"version_order" numeric DEFAULT 100,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__loan_products_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_loan_products_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_loan_products_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"lenders_id" integer,
  	"loan_products_id" integer
  );
  
  CREATE TABLE "lenders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"type" "enum_lenders_type",
  	"logo_id" integer,
  	"website" varchar,
  	"slug" varchar,
  	"show_on_site" boolean DEFAULT true,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_lenders_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_lenders_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_name" varchar,
  	"version_type" "enum__lenders_v_version_type",
  	"version_logo_id" integer,
  	"version_website" varchar,
  	"version_slug" varchar,
  	"version_show_on_site" boolean DEFAULT true,
  	"version_order" numeric DEFAULT 100,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__lenders_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "offers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"summary" varchar,
  	"terms" varchar,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"loan_product_id" integer,
  	"lender_id" integer,
  	"badge" varchar,
  	"cta_label" varchar DEFAULT 'Ask about this offer',
  	"image_id" integer,
  	"slug" varchar,
  	"pinned" boolean DEFAULT false,
  	"order" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_offers_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_offers_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_summary" varchar,
  	"version_terms" varchar,
  	"version_starts_at" timestamp(3) with time zone,
  	"version_ends_at" timestamp(3) with time zone,
  	"version_loan_product_id" integer,
  	"version_lender_id" integer,
  	"version_badge" varchar,
  	"version_cta_label" varchar DEFAULT 'Ask about this offer',
  	"version_image_id" integer,
  	"version_slug" varchar,
  	"version_pinned" boolean DEFAULT false,
  	"version_order" numeric DEFAULT 100,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__offers_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"role" "enum_users_role" DEFAULT 'staff' NOT NULL,
  	"phone" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "enquiry_attempts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"ip_hash" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"leads_id" integer,
  	"posts_id" integer,
  	"categories_id" integer,
  	"faqs_id" integer,
  	"testimonials_id" integer,
  	"team_id" integer,
  	"pages_id" integer,
  	"cities_id" integer,
  	"media_id" integer,
  	"loan_products_id" integer,
  	"lenders_id" integer,
  	"offers_id" integer,
  	"users_id" integer,
  	"enquiry_attempts_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "home_page_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"sentence" varchar DEFAULT 'I need a [loan] of [amount] for [years]',
  	"cta_label" varchar DEFAULT 'Check eligibility',
  	"secondary_cta_label" varchar,
  	"note" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_trust_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_profiles_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"link_label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "home_page_blocks_profiles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_offers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_process_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "home_page_blocks_process" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_calculators" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_why_us_points" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "home_page_blocks_why_us" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_lenders" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_testimonials" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_blog" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"count" numeric DEFAULT 3,
  	"link_label" varchar,
  	"href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_areas" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page_blocks_cta_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_no_index" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "home_page_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"loan_products_id" integer
  );
  
  CREATE TABLE "_home_page_v_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"sentence" varchar DEFAULT 'I need a [loan] of [amount] for [years]',
  	"cta_label" varchar DEFAULT 'Check eligibility',
  	"secondary_cta_label" varchar,
  	"note" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_trust_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_profiles_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_profiles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_offers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_process_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_process" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_calculators" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_why_us_points" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_why_us" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_lenders" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_testimonials" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_blog" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"count" numeric DEFAULT 3,
  	"link_label" varchar,
  	"href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_areas" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"link_label" varchar,
  	"href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v_blocks_cta_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_no_index" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_home_page_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"loan_products_id" integer
  );
  
  CREATE TABLE "about_page_photos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"caption" varchar
  );
  
  CREATE TABLE "about_page_awards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"issuer" varchar,
  	"year" numeric,
  	"image_id" integer
  );
  
  CREATE TABLE "about_page_videos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "about_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"intro" varchar,
  	"story" jsonb,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_no_index" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_about_page_v_version_photos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"caption" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_about_page_v_version_awards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"issuer" varchar,
  	"year" numeric,
  	"image_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_about_page_v_version_videos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_about_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_heading" varchar,
  	"version_intro" varchar,
  	"version_story" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_no_index" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "navigation_header_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"href" varchar NOT NULL
  );
  
  CREATE TABLE "navigation_footer_columns_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"href" varchar NOT NULL
  );
  
  CREATE TABLE "navigation_footer_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL
  );
  
  CREATE TABLE "navigation" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "site_settings_contact_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"days" varchar NOT NULL,
  	"time" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"business_name" varchar DEFAULT 'Master FinServe' NOT NULL,
  	"business_legal_type" varchar DEFAULT 'Sole proprietorship',
  	"business_owner" varchar,
  	"business_founded_year" numeric,
  	"business_tagline" varchar,
  	"business_logo_id" integer,
  	"contact_phone" varchar,
  	"contact_whatsapp" varchar,
  	"contact_default_message" varchar,
  	"contact_email" varchar,
  	"contact_address" varchar,
  	"contact_maps_url" varchar,
  	"contact_call_hours_note" varchar,
  	"social_facebook" varchar,
  	"social_instagram" varchar,
  	"social_linkedin" varchar,
  	"social_youtube" varchar,
  	"social_x" varchar,
  	"social_google_business" varchar,
  	"grievance_name" varchar,
  	"grievance_phone" varchar,
  	"grievance_email" varchar,
  	"grievance_ack_hours" numeric DEFAULT 48,
  	"grievance_resolve_days" numeric DEFAULT 15,
  	"compliance_disclaimer" varchar,
  	"compliance_fraud_warning" varchar,
  	"compliance_show_commission_disclosure" boolean DEFAULT false,
  	"compliance_commission_disclosure" varchar,
  	"announcement_enabled" boolean DEFAULT false,
  	"announcement_text" varchar,
  	"announcement_link" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_site_settings_v_version_contact_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"days" varchar NOT NULL,
  	"time" varchar NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_site_settings_v_version_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"label" varchar NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_site_settings_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_business_name" varchar DEFAULT 'Master FinServe' NOT NULL,
  	"version_business_legal_type" varchar DEFAULT 'Sole proprietorship',
  	"version_business_owner" varchar,
  	"version_business_founded_year" numeric,
  	"version_business_tagline" varchar,
  	"version_business_logo_id" integer,
  	"version_contact_phone" varchar,
  	"version_contact_whatsapp" varchar,
  	"version_contact_default_message" varchar,
  	"version_contact_email" varchar,
  	"version_contact_address" varchar,
  	"version_contact_maps_url" varchar,
  	"version_contact_call_hours_note" varchar,
  	"version_social_facebook" varchar,
  	"version_social_instagram" varchar,
  	"version_social_linkedin" varchar,
  	"version_social_youtube" varchar,
  	"version_social_x" varchar,
  	"version_social_google_business" varchar,
  	"version_grievance_name" varchar,
  	"version_grievance_phone" varchar,
  	"version_grievance_email" varchar,
  	"version_grievance_ack_hours" numeric DEFAULT 48,
  	"version_grievance_resolve_days" numeric DEFAULT 15,
  	"version_compliance_disclaimer" varchar,
  	"version_compliance_fraud_warning" varchar,
  	"version_compliance_show_commission_disclosure" boolean DEFAULT false,
  	"version_compliance_commission_disclosure" varchar,
  	"version_announcement_enabled" boolean DEFAULT false,
  	"version_announcement_text" varchar,
  	"version_announcement_link" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "enquiry_form_steps_fields_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"value" varchar
  );
  
  CREATE TABLE "enquiry_form_steps_fields" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"type" "enum_enquiry_form_steps_fields_type" DEFAULT 'text' NOT NULL,
  	"key" varchar NOT NULL,
  	"maps_to" "enum_enquiry_form_steps_fields_maps_to" DEFAULT 'none' NOT NULL,
  	"placeholder" varchar,
  	"help" varchar,
  	"required" boolean DEFAULT false,
  	"width" "enum_enquiry_form_steps_fields_width" DEFAULT 'full'
  );
  
  CREATE TABLE "enquiry_form_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar
  );
  
  CREATE TABLE "enquiry_form_notify_emails" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL
  );
  
  CREATE TABLE "enquiry_form" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"consent_text" varchar DEFAULT 'I am 18 or older. I agree that Master FinServe may collect the details in this form, contact me by phone, SMS, WhatsApp and email about this loan enquiry, and share them with lenders on its partner list to check eligibility. I have read the Privacy Policy and Terms. I can withdraw consent at any time.' NOT NULL,
  	"marketing_consent_text" varchar,
  	"submit_label" varchar DEFAULT 'Send enquiry' NOT NULL,
  	"success_title" varchar DEFAULT 'We have your enquiry' NOT NULL,
  	"success_message" varchar DEFAULT 'We will call you during office hours.',
  	"auto_reply" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "calculators" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"emi_enabled" boolean DEFAULT true,
  	"emi_amount_min" numeric DEFAULT 50000 NOT NULL,
  	"emi_amount_max" numeric DEFAULT 50000000 NOT NULL,
  	"emi_amount_step" numeric DEFAULT 10000 NOT NULL,
  	"emi_amount_default" numeric DEFAULT 500000 NOT NULL,
  	"emi_rate_min" numeric DEFAULT 7 NOT NULL,
  	"emi_rate_max" numeric DEFAULT 36 NOT NULL,
  	"emi_rate_step" numeric DEFAULT 0.05 NOT NULL,
  	"emi_rate_default" numeric DEFAULT 13 NOT NULL,
  	"emi_months_min" numeric DEFAULT 6 NOT NULL,
  	"emi_months_max" numeric DEFAULT 360 NOT NULL,
  	"emi_months_step" numeric DEFAULT 6 NOT NULL,
  	"emi_months_default" numeric DEFAULT 48 NOT NULL,
  	"emi_disclaimer" varchar DEFAULT 'An estimate, not an offer. The lender decides the final rate, charges and EMI.' NOT NULL,
  	"eligibility_enabled" boolean DEFAULT true,
  	"eligibility_income_min" numeric DEFAULT 15000 NOT NULL,
  	"eligibility_income_max" numeric DEFAULT 1000000 NOT NULL,
  	"eligibility_income_step" numeric DEFAULT 1000 NOT NULL,
  	"eligibility_income_default" numeric DEFAULT 50000 NOT NULL,
  	"eligibility_existing_emi_min" numeric DEFAULT 0 NOT NULL,
  	"eligibility_existing_emi_max" numeric DEFAULT 500000 NOT NULL,
  	"eligibility_existing_emi_step" numeric DEFAULT 500 NOT NULL,
  	"eligibility_existing_emi_default" numeric DEFAULT 0 NOT NULL,
  	"eligibility_rate_min" numeric DEFAULT 7 NOT NULL,
  	"eligibility_rate_max" numeric DEFAULT 30 NOT NULL,
  	"eligibility_rate_step" numeric DEFAULT 0.05 NOT NULL,
  	"eligibility_rate_default" numeric DEFAULT 13 NOT NULL,
  	"eligibility_months_min" numeric DEFAULT 12 NOT NULL,
  	"eligibility_months_max" numeric DEFAULT 360 NOT NULL,
  	"eligibility_months_step" numeric DEFAULT 6 NOT NULL,
  	"eligibility_months_default" numeric DEFAULT 60 NOT NULL,
  	"eligibility_foir_percent_min" numeric DEFAULT 40 NOT NULL,
  	"eligibility_foir_percent_max" numeric DEFAULT 65 NOT NULL,
  	"eligibility_foir_percent_step" numeric DEFAULT 5 NOT NULL,
  	"eligibility_foir_percent_default" numeric DEFAULT 50 NOT NULL,
  	"eligibility_property_value_min" numeric DEFAULT 1000000 NOT NULL,
  	"eligibility_property_value_max" numeric DEFAULT 100000000 NOT NULL,
  	"eligibility_property_value_step" numeric DEFAULT 100000 NOT NULL,
  	"eligibility_property_value_default" numeric DEFAULT 5000000 NOT NULL,
  	"eligibility_ltv_percent_min" numeric DEFAULT 30 NOT NULL,
  	"eligibility_ltv_percent_max" numeric DEFAULT 75 NOT NULL,
  	"eligibility_ltv_percent_step" numeric DEFAULT 5 NOT NULL,
  	"eligibility_ltv_percent_default" numeric DEFAULT 60 NOT NULL,
  	"eligibility_age_min" numeric DEFAULT 21 NOT NULL,
  	"eligibility_age_max" numeric DEFAULT 70 NOT NULL,
  	"eligibility_age_step" numeric DEFAULT 1 NOT NULL,
  	"eligibility_age_default" numeric DEFAULT 35 NOT NULL,
  	"eligibility_retirement_age_salaried" numeric DEFAULT 60,
  	"eligibility_max_age_self_employed" numeric DEFAULT 65,
  	"eligibility_disclaimer" varchar DEFAULT 'A rough estimate, not an approval or an offer. Lenders also check credit history, work and other loans.' NOT NULL,
  	"balance_transfer_enabled" boolean DEFAULT true,
  	"balance_transfer_amount_min" numeric DEFAULT 100000 NOT NULL,
  	"balance_transfer_amount_max" numeric DEFAULT 50000000 NOT NULL,
  	"balance_transfer_amount_step" numeric DEFAULT 10000 NOT NULL,
  	"balance_transfer_amount_default" numeric DEFAULT 800000 NOT NULL,
  	"balance_transfer_current_rate_min" numeric DEFAULT 7 NOT NULL,
  	"balance_transfer_current_rate_max" numeric DEFAULT 36 NOT NULL,
  	"balance_transfer_current_rate_step" numeric DEFAULT 0.05 NOT NULL,
  	"balance_transfer_current_rate_default" numeric DEFAULT 16 NOT NULL,
  	"balance_transfer_months_min" numeric DEFAULT 12 NOT NULL,
  	"balance_transfer_months_max" numeric DEFAULT 360 NOT NULL,
  	"balance_transfer_months_step" numeric DEFAULT 6 NOT NULL,
  	"balance_transfer_months_default" numeric DEFAULT 60 NOT NULL,
  	"balance_transfer_emis_paid_min" numeric DEFAULT 1 NOT NULL,
  	"balance_transfer_emis_paid_max" numeric DEFAULT 300 NOT NULL,
  	"balance_transfer_emis_paid_step" numeric DEFAULT 1 NOT NULL,
  	"balance_transfer_emis_paid_default" numeric DEFAULT 12 NOT NULL,
  	"balance_transfer_new_rate_min" numeric DEFAULT 7 NOT NULL,
  	"balance_transfer_new_rate_max" numeric DEFAULT 30 NOT NULL,
  	"balance_transfer_new_rate_step" numeric DEFAULT 0.05 NOT NULL,
  	"balance_transfer_new_rate_default" numeric DEFAULT 12 NOT NULL,
  	"balance_transfer_new_months_min" numeric DEFAULT 6 NOT NULL,
  	"balance_transfer_new_months_max" numeric DEFAULT 360 NOT NULL,
  	"balance_transfer_new_months_step" numeric DEFAULT 6 NOT NULL,
  	"balance_transfer_new_months_default" numeric DEFAULT 48 NOT NULL,
  	"balance_transfer_processing_fee_percent_min" numeric DEFAULT 0 NOT NULL,
  	"balance_transfer_processing_fee_percent_max" numeric DEFAULT 5 NOT NULL,
  	"balance_transfer_processing_fee_percent_step" numeric DEFAULT 0.05 NOT NULL,
  	"balance_transfer_processing_fee_percent_default" numeric DEFAULT 1 NOT NULL,
  	"balance_transfer_foreclosure_percent_min" numeric DEFAULT 0 NOT NULL,
  	"balance_transfer_foreclosure_percent_max" numeric DEFAULT 6 NOT NULL,
  	"balance_transfer_foreclosure_percent_step" numeric DEFAULT 0.1 NOT NULL,
  	"balance_transfer_foreclosure_percent_default" numeric DEFAULT 3 NOT NULL,
  	"balance_transfer_other_costs_min" numeric DEFAULT 0 NOT NULL,
  	"balance_transfer_other_costs_max" numeric DEFAULT 500000 NOT NULL,
  	"balance_transfer_other_costs_step" numeric DEFAULT 500 NOT NULL,
  	"balance_transfer_other_costs_default" numeric DEFAULT 0 NOT NULL,
  	"balance_transfer_gst_percent" numeric DEFAULT 18 NOT NULL,
  	"balance_transfer_disclaimer" varchar DEFAULT 'An estimate. Actual closure amounts depend on dates, your agreement and lender charges.' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "seo_settings_pages" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"path" "enum_seo_settings_pages_path" NOT NULL,
  	"title" varchar,
  	"description" varchar
  );
  
  CREATE TABLE "seo_settings_target_keywords" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"keyword" varchar NOT NULL,
  	"page" varchar,
  	"note" varchar
  );
  
  CREATE TABLE "seo_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title_template" varchar DEFAULT '%s | Master FinServe',
  	"default_title" varchar,
  	"default_description" varchar,
  	"og_image_id" integer,
  	"ga4_id" varchar,
  	"meta_pixel_id" varchar,
  	"google_verification" varchar,
  	"bing_verification" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "crm_settings_lead_sources" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "crm_settings_whatsapp_templates" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"message" varchar NOT NULL
  );
  
  CREATE TABLE "crm_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "leads_notes" ADD CONSTRAINT "leads_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "leads_activity" ADD CONSTRAINT "leads_activity_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "leads" ADD CONSTRAINT "leads_loan_product_id_loan_products_id_fk" FOREIGN KEY ("loan_product_id") REFERENCES "public"."loan_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leads" ADD CONSTRAINT "leads_lender_id_lenders_id_fk" FOREIGN KEY ("lender_id") REFERENCES "public"."lenders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_to_id_users_id_fk" FOREIGN KEY ("assigned_to_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_team_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_reviewer_id_team_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_related_product_id_loan_products_id_fk" FOREIGN KEY ("related_product_id") REFERENCES "public"."loan_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_texts" ADD CONSTRAINT "posts_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_parent_id_posts_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_cover_id_media_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_category_id_categories_id_fk" FOREIGN KEY ("version_category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_author_id_team_id_fk" FOREIGN KEY ("version_author_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_reviewer_id_team_id_fk" FOREIGN KEY ("version_reviewer_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_related_product_id_loan_products_id_fk" FOREIGN KEY ("version_related_product_id") REFERENCES "public"."loan_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v_texts" ADD CONSTRAINT "_posts_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_faqs_v" ADD CONSTRAINT "_faqs_v_parent_id_faqs_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."faqs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_loan_product_id_loan_products_id_fk" FOREIGN KEY ("loan_product_id") REFERENCES "public"."loan_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_testimonials_v" ADD CONSTRAINT "_testimonials_v_parent_id_testimonials_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."testimonials"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_testimonials_v" ADD CONSTRAINT "_testimonials_v_version_loan_product_id_loan_products_id_fk" FOREIGN KEY ("version_loan_product_id") REFERENCES "public"."loan_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_testimonials_v" ADD CONSTRAINT "_testimonials_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "team" ADD CONSTRAINT "team_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_team_v" ADD CONSTRAINT "_team_v_parent_id_team_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_team_v" ADD CONSTRAINT "_team_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cities_faqs" ADD CONSTRAINT "cities_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "cities" ADD CONSTRAINT "cities_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_cities_v_version_faqs" ADD CONSTRAINT "_cities_v_version_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_cities_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_cities_v" ADD CONSTRAINT "_cities_v_parent_id_cities_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."cities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_cities_v" ADD CONSTRAINT "_cities_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "loan_products_faqs" ADD CONSTRAINT "loan_products_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."loan_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "loan_products" ADD CONSTRAINT "loan_products_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "loan_products_texts" ADD CONSTRAINT "loan_products_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."loan_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "loan_products_rels" ADD CONSTRAINT "loan_products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."loan_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "loan_products_rels" ADD CONSTRAINT "loan_products_rels_lenders_fk" FOREIGN KEY ("lenders_id") REFERENCES "public"."lenders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "loan_products_rels" ADD CONSTRAINT "loan_products_rels_loan_products_fk" FOREIGN KEY ("loan_products_id") REFERENCES "public"."loan_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_loan_products_v_version_faqs" ADD CONSTRAINT "_loan_products_v_version_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_loan_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_loan_products_v" ADD CONSTRAINT "_loan_products_v_parent_id_loan_products_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."loan_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_loan_products_v" ADD CONSTRAINT "_loan_products_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_loan_products_v_texts" ADD CONSTRAINT "_loan_products_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_loan_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_loan_products_v_rels" ADD CONSTRAINT "_loan_products_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_loan_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_loan_products_v_rels" ADD CONSTRAINT "_loan_products_v_rels_lenders_fk" FOREIGN KEY ("lenders_id") REFERENCES "public"."lenders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_loan_products_v_rels" ADD CONSTRAINT "_loan_products_v_rels_loan_products_fk" FOREIGN KEY ("loan_products_id") REFERENCES "public"."loan_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "lenders" ADD CONSTRAINT "lenders_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_lenders_v" ADD CONSTRAINT "_lenders_v_parent_id_lenders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."lenders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_lenders_v" ADD CONSTRAINT "_lenders_v_version_logo_id_media_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "offers" ADD CONSTRAINT "offers_loan_product_id_loan_products_id_fk" FOREIGN KEY ("loan_product_id") REFERENCES "public"."loan_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "offers" ADD CONSTRAINT "offers_lender_id_lenders_id_fk" FOREIGN KEY ("lender_id") REFERENCES "public"."lenders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "offers" ADD CONSTRAINT "offers_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_offers_v" ADD CONSTRAINT "_offers_v_parent_id_offers_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."offers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_offers_v" ADD CONSTRAINT "_offers_v_version_loan_product_id_loan_products_id_fk" FOREIGN KEY ("version_loan_product_id") REFERENCES "public"."loan_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_offers_v" ADD CONSTRAINT "_offers_v_version_lender_id_lenders_id_fk" FOREIGN KEY ("version_lender_id") REFERENCES "public"."lenders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_offers_v" ADD CONSTRAINT "_offers_v_version_image_id_media_id_fk" FOREIGN KEY ("version_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_leads_fk" FOREIGN KEY ("leads_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_testimonials_fk" FOREIGN KEY ("testimonials_id") REFERENCES "public"."testimonials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_team_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cities_fk" FOREIGN KEY ("cities_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_loan_products_fk" FOREIGN KEY ("loan_products_id") REFERENCES "public"."loan_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_lenders_fk" FOREIGN KEY ("lenders_id") REFERENCES "public"."lenders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_offers_fk" FOREIGN KEY ("offers_id") REFERENCES "public"."offers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_enquiry_attempts_fk" FOREIGN KEY ("enquiry_attempts_id") REFERENCES "public"."enquiry_attempts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_hero" ADD CONSTRAINT "home_page_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_trust_stats" ADD CONSTRAINT "home_page_blocks_trust_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_products" ADD CONSTRAINT "home_page_blocks_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_profiles_items" ADD CONSTRAINT "home_page_blocks_profiles_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page_blocks_profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_profiles" ADD CONSTRAINT "home_page_blocks_profiles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_offers" ADD CONSTRAINT "home_page_blocks_offers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_process_steps" ADD CONSTRAINT "home_page_blocks_process_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page_blocks_process"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_process" ADD CONSTRAINT "home_page_blocks_process_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_calculators" ADD CONSTRAINT "home_page_blocks_calculators_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_why_us_points" ADD CONSTRAINT "home_page_blocks_why_us_points_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page_blocks_why_us"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_why_us" ADD CONSTRAINT "home_page_blocks_why_us_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_lenders" ADD CONSTRAINT "home_page_blocks_lenders_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_testimonials" ADD CONSTRAINT "home_page_blocks_testimonials_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_faqs" ADD CONSTRAINT "home_page_blocks_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_blog" ADD CONSTRAINT "home_page_blocks_blog_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_areas" ADD CONSTRAINT "home_page_blocks_areas_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_blocks_cta_form" ADD CONSTRAINT "home_page_blocks_cta_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page" ADD CONSTRAINT "home_page_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "home_page_rels" ADD CONSTRAINT "home_page_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."home_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_page_rels" ADD CONSTRAINT "home_page_rels_loan_products_fk" FOREIGN KEY ("loan_products_id") REFERENCES "public"."loan_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_hero" ADD CONSTRAINT "_home_page_v_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_trust_stats" ADD CONSTRAINT "_home_page_v_blocks_trust_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_products" ADD CONSTRAINT "_home_page_v_blocks_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_profiles_items" ADD CONSTRAINT "_home_page_v_blocks_profiles_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v_blocks_profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_profiles" ADD CONSTRAINT "_home_page_v_blocks_profiles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_offers" ADD CONSTRAINT "_home_page_v_blocks_offers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_process_steps" ADD CONSTRAINT "_home_page_v_blocks_process_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v_blocks_process"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_process" ADD CONSTRAINT "_home_page_v_blocks_process_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_calculators" ADD CONSTRAINT "_home_page_v_blocks_calculators_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_why_us_points" ADD CONSTRAINT "_home_page_v_blocks_why_us_points_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v_blocks_why_us"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_why_us" ADD CONSTRAINT "_home_page_v_blocks_why_us_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_lenders" ADD CONSTRAINT "_home_page_v_blocks_lenders_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_testimonials" ADD CONSTRAINT "_home_page_v_blocks_testimonials_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_faqs" ADD CONSTRAINT "_home_page_v_blocks_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_blog" ADD CONSTRAINT "_home_page_v_blocks_blog_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_areas" ADD CONSTRAINT "_home_page_v_blocks_areas_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_blocks_cta_form" ADD CONSTRAINT "_home_page_v_blocks_cta_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v" ADD CONSTRAINT "_home_page_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_home_page_v_rels" ADD CONSTRAINT "_home_page_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_home_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_page_v_rels" ADD CONSTRAINT "_home_page_v_rels_loan_products_fk" FOREIGN KEY ("loan_products_id") REFERENCES "public"."loan_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page_photos" ADD CONSTRAINT "about_page_photos_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "about_page_photos" ADD CONSTRAINT "about_page_photos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page_awards" ADD CONSTRAINT "about_page_awards_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "about_page_awards" ADD CONSTRAINT "about_page_awards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page_videos" ADD CONSTRAINT "about_page_videos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page" ADD CONSTRAINT "about_page_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_photos" ADD CONSTRAINT "_about_page_v_version_photos_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_photos" ADD CONSTRAINT "_about_page_v_version_photos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_awards" ADD CONSTRAINT "_about_page_v_version_awards_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_awards" ADD CONSTRAINT "_about_page_v_version_awards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_videos" ADD CONSTRAINT "_about_page_v_version_videos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_page_v" ADD CONSTRAINT "_about_page_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "navigation_header_links" ADD CONSTRAINT "navigation_header_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "navigation_footer_columns_links" ADD CONSTRAINT "navigation_footer_columns_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation_footer_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "navigation_footer_columns" ADD CONSTRAINT "navigation_footer_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_contact_hours" ADD CONSTRAINT "site_settings_contact_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_stats" ADD CONSTRAINT "site_settings_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_business_logo_id_media_id_fk" FOREIGN KEY ("business_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v_version_contact_hours" ADD CONSTRAINT "_site_settings_v_version_contact_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_site_settings_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_site_settings_v_version_stats" ADD CONSTRAINT "_site_settings_v_version_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_site_settings_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_business_logo_id_media_id_fk" FOREIGN KEY ("version_business_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "enquiry_form_steps_fields_options" ADD CONSTRAINT "enquiry_form_steps_fields_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."enquiry_form_steps_fields"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "enquiry_form_steps_fields" ADD CONSTRAINT "enquiry_form_steps_fields_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."enquiry_form_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "enquiry_form_steps" ADD CONSTRAINT "enquiry_form_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."enquiry_form"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "enquiry_form_notify_emails" ADD CONSTRAINT "enquiry_form_notify_emails_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."enquiry_form"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seo_settings_pages" ADD CONSTRAINT "seo_settings_pages_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."seo_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seo_settings_target_keywords" ADD CONSTRAINT "seo_settings_target_keywords_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."seo_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seo_settings" ADD CONSTRAINT "seo_settings_og_image_id_media_id_fk" FOREIGN KEY ("og_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "crm_settings_lead_sources" ADD CONSTRAINT "crm_settings_lead_sources_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."crm_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "crm_settings_whatsapp_templates" ADD CONSTRAINT "crm_settings_whatsapp_templates_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."crm_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "leads_notes_order_idx" ON "leads_notes" USING btree ("_order");
  CREATE INDEX "leads_notes_parent_id_idx" ON "leads_notes" USING btree ("_parent_id");
  CREATE INDEX "leads_activity_order_idx" ON "leads_activity" USING btree ("_order");
  CREATE INDEX "leads_activity_parent_id_idx" ON "leads_activity" USING btree ("_parent_id");
  CREATE INDEX "leads_phone_idx" ON "leads" USING btree ("phone");
  CREATE INDEX "leads_loan_product_idx" ON "leads" USING btree ("loan_product_id");
  CREATE INDEX "leads_lender_idx" ON "leads" USING btree ("lender_id");
  CREATE INDEX "leads_ip_hash_idx" ON "leads" USING btree ("ip_hash");
  CREATE INDEX "leads_stage_idx" ON "leads" USING btree ("stage");
  CREATE INDEX "leads_follow_up_at_idx" ON "leads" USING btree ("follow_up_at");
  CREATE INDEX "leads_assigned_to_idx" ON "leads" USING btree ("assigned_to_id");
  CREATE INDEX "leads_last_enquiry_at_idx" ON "leads" USING btree ("last_enquiry_at");
  CREATE INDEX "leads_updated_at_idx" ON "leads" USING btree ("updated_at");
  CREATE INDEX "leads_created_at_idx" ON "leads" USING btree ("created_at");
  CREATE INDEX "posts_cover_idx" ON "posts" USING btree ("cover_id");
  CREATE INDEX "posts_meta_meta_image_idx" ON "posts" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "posts_slug_idx" ON "posts" USING btree ("slug");
  CREATE INDEX "posts_category_idx" ON "posts" USING btree ("category_id");
  CREATE INDEX "posts_author_idx" ON "posts" USING btree ("author_id");
  CREATE INDEX "posts_reviewer_idx" ON "posts" USING btree ("reviewer_id");
  CREATE INDEX "posts_published_at_idx" ON "posts" USING btree ("published_at");
  CREATE INDEX "posts_related_product_idx" ON "posts" USING btree ("related_product_id");
  CREATE INDEX "posts_updated_at_idx" ON "posts" USING btree ("updated_at");
  CREATE INDEX "posts_created_at_idx" ON "posts" USING btree ("created_at");
  CREATE INDEX "posts__status_idx" ON "posts" USING btree ("_status");
  CREATE INDEX "posts_texts_order_parent" ON "posts_texts" USING btree ("order","parent_id");
  CREATE INDEX "_posts_v_parent_idx" ON "_posts_v" USING btree ("parent_id");
  CREATE INDEX "_posts_v_version_version_cover_idx" ON "_posts_v" USING btree ("version_cover_id");
  CREATE INDEX "_posts_v_version_meta_version_meta_image_idx" ON "_posts_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_posts_v_version_version_slug_idx" ON "_posts_v" USING btree ("version_slug");
  CREATE INDEX "_posts_v_version_version_category_idx" ON "_posts_v" USING btree ("version_category_id");
  CREATE INDEX "_posts_v_version_version_author_idx" ON "_posts_v" USING btree ("version_author_id");
  CREATE INDEX "_posts_v_version_version_reviewer_idx" ON "_posts_v" USING btree ("version_reviewer_id");
  CREATE INDEX "_posts_v_version_version_published_at_idx" ON "_posts_v" USING btree ("version_published_at");
  CREATE INDEX "_posts_v_version_version_related_product_idx" ON "_posts_v" USING btree ("version_related_product_id");
  CREATE INDEX "_posts_v_version_version_updated_at_idx" ON "_posts_v" USING btree ("version_updated_at");
  CREATE INDEX "_posts_v_version_version_created_at_idx" ON "_posts_v" USING btree ("version_created_at");
  CREATE INDEX "_posts_v_version_version__status_idx" ON "_posts_v" USING btree ("version__status");
  CREATE INDEX "_posts_v_created_at_idx" ON "_posts_v" USING btree ("created_at");
  CREATE INDEX "_posts_v_updated_at_idx" ON "_posts_v" USING btree ("updated_at");
  CREATE INDEX "_posts_v_latest_idx" ON "_posts_v" USING btree ("latest");
  CREATE INDEX "_posts_v_texts_order_parent" ON "_posts_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "categories_meta_meta_image_idx" ON "categories" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "categories_slug_idx" ON "categories" USING btree ("slug");
  CREATE INDEX "categories_order_idx" ON "categories" USING btree ("order");
  CREATE INDEX "categories_updated_at_idx" ON "categories" USING btree ("updated_at");
  CREATE INDEX "categories_created_at_idx" ON "categories" USING btree ("created_at");
  CREATE UNIQUE INDEX "faqs_slug_idx" ON "faqs" USING btree ("slug");
  CREATE INDEX "faqs_order_idx" ON "faqs" USING btree ("order");
  CREATE INDEX "faqs_updated_at_idx" ON "faqs" USING btree ("updated_at");
  CREATE INDEX "faqs_created_at_idx" ON "faqs" USING btree ("created_at");
  CREATE INDEX "faqs__status_idx" ON "faqs" USING btree ("_status");
  CREATE INDEX "_faqs_v_parent_idx" ON "_faqs_v" USING btree ("parent_id");
  CREATE INDEX "_faqs_v_version_version_slug_idx" ON "_faqs_v" USING btree ("version_slug");
  CREATE INDEX "_faqs_v_version_version_order_idx" ON "_faqs_v" USING btree ("version_order");
  CREATE INDEX "_faqs_v_version_version_updated_at_idx" ON "_faqs_v" USING btree ("version_updated_at");
  CREATE INDEX "_faqs_v_version_version_created_at_idx" ON "_faqs_v" USING btree ("version_created_at");
  CREATE INDEX "_faqs_v_version_version__status_idx" ON "_faqs_v" USING btree ("version__status");
  CREATE INDEX "_faqs_v_created_at_idx" ON "_faqs_v" USING btree ("created_at");
  CREATE INDEX "_faqs_v_updated_at_idx" ON "_faqs_v" USING btree ("updated_at");
  CREATE INDEX "_faqs_v_latest_idx" ON "_faqs_v" USING btree ("latest");
  CREATE INDEX "testimonials_loan_product_idx" ON "testimonials" USING btree ("loan_product_id");
  CREATE INDEX "testimonials_photo_idx" ON "testimonials" USING btree ("photo_id");
  CREATE UNIQUE INDEX "testimonials_slug_idx" ON "testimonials" USING btree ("slug");
  CREATE INDEX "testimonials_order_idx" ON "testimonials" USING btree ("order");
  CREATE INDEX "testimonials_updated_at_idx" ON "testimonials" USING btree ("updated_at");
  CREATE INDEX "testimonials_created_at_idx" ON "testimonials" USING btree ("created_at");
  CREATE INDEX "testimonials__status_idx" ON "testimonials" USING btree ("_status");
  CREATE INDEX "_testimonials_v_parent_idx" ON "_testimonials_v" USING btree ("parent_id");
  CREATE INDEX "_testimonials_v_version_version_loan_product_idx" ON "_testimonials_v" USING btree ("version_loan_product_id");
  CREATE INDEX "_testimonials_v_version_version_photo_idx" ON "_testimonials_v" USING btree ("version_photo_id");
  CREATE INDEX "_testimonials_v_version_version_slug_idx" ON "_testimonials_v" USING btree ("version_slug");
  CREATE INDEX "_testimonials_v_version_version_order_idx" ON "_testimonials_v" USING btree ("version_order");
  CREATE INDEX "_testimonials_v_version_version_updated_at_idx" ON "_testimonials_v" USING btree ("version_updated_at");
  CREATE INDEX "_testimonials_v_version_version_created_at_idx" ON "_testimonials_v" USING btree ("version_created_at");
  CREATE INDEX "_testimonials_v_version_version__status_idx" ON "_testimonials_v" USING btree ("version__status");
  CREATE INDEX "_testimonials_v_created_at_idx" ON "_testimonials_v" USING btree ("created_at");
  CREATE INDEX "_testimonials_v_updated_at_idx" ON "_testimonials_v" USING btree ("updated_at");
  CREATE INDEX "_testimonials_v_latest_idx" ON "_testimonials_v" USING btree ("latest");
  CREATE INDEX "team_photo_idx" ON "team" USING btree ("photo_id");
  CREATE UNIQUE INDEX "team_slug_idx" ON "team" USING btree ("slug");
  CREATE INDEX "team_order_idx" ON "team" USING btree ("order");
  CREATE INDEX "team_updated_at_idx" ON "team" USING btree ("updated_at");
  CREATE INDEX "team_created_at_idx" ON "team" USING btree ("created_at");
  CREATE INDEX "team__status_idx" ON "team" USING btree ("_status");
  CREATE INDEX "_team_v_parent_idx" ON "_team_v" USING btree ("parent_id");
  CREATE INDEX "_team_v_version_version_photo_idx" ON "_team_v" USING btree ("version_photo_id");
  CREATE INDEX "_team_v_version_version_slug_idx" ON "_team_v" USING btree ("version_slug");
  CREATE INDEX "_team_v_version_version_order_idx" ON "_team_v" USING btree ("version_order");
  CREATE INDEX "_team_v_version_version_updated_at_idx" ON "_team_v" USING btree ("version_updated_at");
  CREATE INDEX "_team_v_version_version_created_at_idx" ON "_team_v" USING btree ("version_created_at");
  CREATE INDEX "_team_v_version_version__status_idx" ON "_team_v" USING btree ("version__status");
  CREATE INDEX "_team_v_created_at_idx" ON "_team_v" USING btree ("created_at");
  CREATE INDEX "_team_v_updated_at_idx" ON "_team_v" USING btree ("updated_at");
  CREATE INDEX "_team_v_latest_idx" ON "_team_v" USING btree ("latest");
  CREATE INDEX "pages_meta_meta_image_idx" ON "pages" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "pages_slug_idx" ON "pages" USING btree ("slug");
  CREATE INDEX "pages_order_idx" ON "pages" USING btree ("order");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_meta_version_meta_image_idx" ON "_pages_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_pages_v_version_version_slug_idx" ON "_pages_v" USING btree ("version_slug");
  CREATE INDEX "_pages_v_version_version_order_idx" ON "_pages_v" USING btree ("version_order");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "cities_faqs_order_idx" ON "cities_faqs" USING btree ("_order");
  CREATE INDEX "cities_faqs_parent_id_idx" ON "cities_faqs" USING btree ("_parent_id");
  CREATE INDEX "cities_meta_meta_image_idx" ON "cities" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "cities_slug_idx" ON "cities" USING btree ("slug");
  CREATE INDEX "cities_order_idx" ON "cities" USING btree ("order");
  CREATE INDEX "cities_updated_at_idx" ON "cities" USING btree ("updated_at");
  CREATE INDEX "cities_created_at_idx" ON "cities" USING btree ("created_at");
  CREATE INDEX "cities__status_idx" ON "cities" USING btree ("_status");
  CREATE INDEX "_cities_v_version_faqs_order_idx" ON "_cities_v_version_faqs" USING btree ("_order");
  CREATE INDEX "_cities_v_version_faqs_parent_id_idx" ON "_cities_v_version_faqs" USING btree ("_parent_id");
  CREATE INDEX "_cities_v_parent_idx" ON "_cities_v" USING btree ("parent_id");
  CREATE INDEX "_cities_v_version_meta_version_meta_image_idx" ON "_cities_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_cities_v_version_version_slug_idx" ON "_cities_v" USING btree ("version_slug");
  CREATE INDEX "_cities_v_version_version_order_idx" ON "_cities_v" USING btree ("version_order");
  CREATE INDEX "_cities_v_version_version_updated_at_idx" ON "_cities_v" USING btree ("version_updated_at");
  CREATE INDEX "_cities_v_version_version_created_at_idx" ON "_cities_v" USING btree ("version_created_at");
  CREATE INDEX "_cities_v_version_version__status_idx" ON "_cities_v" USING btree ("version__status");
  CREATE INDEX "_cities_v_created_at_idx" ON "_cities_v" USING btree ("created_at");
  CREATE INDEX "_cities_v_updated_at_idx" ON "_cities_v" USING btree ("updated_at");
  CREATE INDEX "_cities_v_latest_idx" ON "_cities_v" USING btree ("latest");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "media_sizes_thumb_sizes_thumb_filename_idx" ON "media" USING btree ("sizes_thumb_filename");
  CREATE INDEX "media_sizes_card_sizes_card_filename_idx" ON "media" USING btree ("sizes_card_filename");
  CREATE INDEX "media_sizes_hero_sizes_hero_filename_idx" ON "media" USING btree ("sizes_hero_filename");
  CREATE INDEX "media_sizes_og_sizes_og_filename_idx" ON "media" USING btree ("sizes_og_filename");
  CREATE INDEX "loan_products_faqs_order_idx" ON "loan_products_faqs" USING btree ("_order");
  CREATE INDEX "loan_products_faqs_parent_id_idx" ON "loan_products_faqs" USING btree ("_parent_id");
  CREATE INDEX "loan_products_meta_meta_image_idx" ON "loan_products" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "loan_products_slug_idx" ON "loan_products" USING btree ("slug");
  CREATE INDEX "loan_products_order_idx" ON "loan_products" USING btree ("order");
  CREATE INDEX "loan_products_updated_at_idx" ON "loan_products" USING btree ("updated_at");
  CREATE INDEX "loan_products_created_at_idx" ON "loan_products" USING btree ("created_at");
  CREATE INDEX "loan_products__status_idx" ON "loan_products" USING btree ("_status");
  CREATE INDEX "loan_products_texts_order_parent" ON "loan_products_texts" USING btree ("order","parent_id");
  CREATE INDEX "loan_products_rels_order_idx" ON "loan_products_rels" USING btree ("order");
  CREATE INDEX "loan_products_rels_parent_idx" ON "loan_products_rels" USING btree ("parent_id");
  CREATE INDEX "loan_products_rels_path_idx" ON "loan_products_rels" USING btree ("path");
  CREATE INDEX "loan_products_rels_lenders_id_idx" ON "loan_products_rels" USING btree ("lenders_id");
  CREATE INDEX "loan_products_rels_loan_products_id_idx" ON "loan_products_rels" USING btree ("loan_products_id");
  CREATE INDEX "_loan_products_v_version_faqs_order_idx" ON "_loan_products_v_version_faqs" USING btree ("_order");
  CREATE INDEX "_loan_products_v_version_faqs_parent_id_idx" ON "_loan_products_v_version_faqs" USING btree ("_parent_id");
  CREATE INDEX "_loan_products_v_parent_idx" ON "_loan_products_v" USING btree ("parent_id");
  CREATE INDEX "_loan_products_v_version_meta_version_meta_image_idx" ON "_loan_products_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_loan_products_v_version_version_slug_idx" ON "_loan_products_v" USING btree ("version_slug");
  CREATE INDEX "_loan_products_v_version_version_order_idx" ON "_loan_products_v" USING btree ("version_order");
  CREATE INDEX "_loan_products_v_version_version_updated_at_idx" ON "_loan_products_v" USING btree ("version_updated_at");
  CREATE INDEX "_loan_products_v_version_version_created_at_idx" ON "_loan_products_v" USING btree ("version_created_at");
  CREATE INDEX "_loan_products_v_version_version__status_idx" ON "_loan_products_v" USING btree ("version__status");
  CREATE INDEX "_loan_products_v_created_at_idx" ON "_loan_products_v" USING btree ("created_at");
  CREATE INDEX "_loan_products_v_updated_at_idx" ON "_loan_products_v" USING btree ("updated_at");
  CREATE INDEX "_loan_products_v_latest_idx" ON "_loan_products_v" USING btree ("latest");
  CREATE INDEX "_loan_products_v_texts_order_parent" ON "_loan_products_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "_loan_products_v_rels_order_idx" ON "_loan_products_v_rels" USING btree ("order");
  CREATE INDEX "_loan_products_v_rels_parent_idx" ON "_loan_products_v_rels" USING btree ("parent_id");
  CREATE INDEX "_loan_products_v_rels_path_idx" ON "_loan_products_v_rels" USING btree ("path");
  CREATE INDEX "_loan_products_v_rels_lenders_id_idx" ON "_loan_products_v_rels" USING btree ("lenders_id");
  CREATE INDEX "_loan_products_v_rels_loan_products_id_idx" ON "_loan_products_v_rels" USING btree ("loan_products_id");
  CREATE INDEX "lenders_logo_idx" ON "lenders" USING btree ("logo_id");
  CREATE UNIQUE INDEX "lenders_slug_idx" ON "lenders" USING btree ("slug");
  CREATE INDEX "lenders_order_idx" ON "lenders" USING btree ("order");
  CREATE INDEX "lenders_updated_at_idx" ON "lenders" USING btree ("updated_at");
  CREATE INDEX "lenders_created_at_idx" ON "lenders" USING btree ("created_at");
  CREATE INDEX "lenders__status_idx" ON "lenders" USING btree ("_status");
  CREATE INDEX "_lenders_v_parent_idx" ON "_lenders_v" USING btree ("parent_id");
  CREATE INDEX "_lenders_v_version_version_logo_idx" ON "_lenders_v" USING btree ("version_logo_id");
  CREATE INDEX "_lenders_v_version_version_slug_idx" ON "_lenders_v" USING btree ("version_slug");
  CREATE INDEX "_lenders_v_version_version_order_idx" ON "_lenders_v" USING btree ("version_order");
  CREATE INDEX "_lenders_v_version_version_updated_at_idx" ON "_lenders_v" USING btree ("version_updated_at");
  CREATE INDEX "_lenders_v_version_version_created_at_idx" ON "_lenders_v" USING btree ("version_created_at");
  CREATE INDEX "_lenders_v_version_version__status_idx" ON "_lenders_v" USING btree ("version__status");
  CREATE INDEX "_lenders_v_created_at_idx" ON "_lenders_v" USING btree ("created_at");
  CREATE INDEX "_lenders_v_updated_at_idx" ON "_lenders_v" USING btree ("updated_at");
  CREATE INDEX "_lenders_v_latest_idx" ON "_lenders_v" USING btree ("latest");
  CREATE INDEX "offers_loan_product_idx" ON "offers" USING btree ("loan_product_id");
  CREATE INDEX "offers_lender_idx" ON "offers" USING btree ("lender_id");
  CREATE INDEX "offers_image_idx" ON "offers" USING btree ("image_id");
  CREATE UNIQUE INDEX "offers_slug_idx" ON "offers" USING btree ("slug");
  CREATE INDEX "offers_order_idx" ON "offers" USING btree ("order");
  CREATE INDEX "offers_updated_at_idx" ON "offers" USING btree ("updated_at");
  CREATE INDEX "offers_created_at_idx" ON "offers" USING btree ("created_at");
  CREATE INDEX "offers__status_idx" ON "offers" USING btree ("_status");
  CREATE INDEX "_offers_v_parent_idx" ON "_offers_v" USING btree ("parent_id");
  CREATE INDEX "_offers_v_version_version_loan_product_idx" ON "_offers_v" USING btree ("version_loan_product_id");
  CREATE INDEX "_offers_v_version_version_lender_idx" ON "_offers_v" USING btree ("version_lender_id");
  CREATE INDEX "_offers_v_version_version_image_idx" ON "_offers_v" USING btree ("version_image_id");
  CREATE INDEX "_offers_v_version_version_slug_idx" ON "_offers_v" USING btree ("version_slug");
  CREATE INDEX "_offers_v_version_version_order_idx" ON "_offers_v" USING btree ("version_order");
  CREATE INDEX "_offers_v_version_version_updated_at_idx" ON "_offers_v" USING btree ("version_updated_at");
  CREATE INDEX "_offers_v_version_version_created_at_idx" ON "_offers_v" USING btree ("version_created_at");
  CREATE INDEX "_offers_v_version_version__status_idx" ON "_offers_v" USING btree ("version__status");
  CREATE INDEX "_offers_v_created_at_idx" ON "_offers_v" USING btree ("created_at");
  CREATE INDEX "_offers_v_updated_at_idx" ON "_offers_v" USING btree ("updated_at");
  CREATE INDEX "_offers_v_latest_idx" ON "_offers_v" USING btree ("latest");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "enquiry_attempts_ip_hash_idx" ON "enquiry_attempts" USING btree ("ip_hash");
  CREATE INDEX "enquiry_attempts_updated_at_idx" ON "enquiry_attempts" USING btree ("updated_at");
  CREATE INDEX "enquiry_attempts_created_at_idx" ON "enquiry_attempts" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_leads_id_idx" ON "payload_locked_documents_rels" USING btree ("leads_id");
  CREATE INDEX "payload_locked_documents_rels_posts_id_idx" ON "payload_locked_documents_rels" USING btree ("posts_id");
  CREATE INDEX "payload_locked_documents_rels_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_faqs_id_idx" ON "payload_locked_documents_rels" USING btree ("faqs_id");
  CREATE INDEX "payload_locked_documents_rels_testimonials_id_idx" ON "payload_locked_documents_rels" USING btree ("testimonials_id");
  CREATE INDEX "payload_locked_documents_rels_team_id_idx" ON "payload_locked_documents_rels" USING btree ("team_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_cities_id_idx" ON "payload_locked_documents_rels" USING btree ("cities_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_loan_products_id_idx" ON "payload_locked_documents_rels" USING btree ("loan_products_id");
  CREATE INDEX "payload_locked_documents_rels_lenders_id_idx" ON "payload_locked_documents_rels" USING btree ("lenders_id");
  CREATE INDEX "payload_locked_documents_rels_offers_id_idx" ON "payload_locked_documents_rels" USING btree ("offers_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_enquiry_attempts_id_idx" ON "payload_locked_documents_rels" USING btree ("enquiry_attempts_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "home_page_blocks_hero_order_idx" ON "home_page_blocks_hero" USING btree ("_order");
  CREATE INDEX "home_page_blocks_hero_parent_id_idx" ON "home_page_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_hero_path_idx" ON "home_page_blocks_hero" USING btree ("_path");
  CREATE INDEX "home_page_blocks_trust_stats_order_idx" ON "home_page_blocks_trust_stats" USING btree ("_order");
  CREATE INDEX "home_page_blocks_trust_stats_parent_id_idx" ON "home_page_blocks_trust_stats" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_trust_stats_path_idx" ON "home_page_blocks_trust_stats" USING btree ("_path");
  CREATE INDEX "home_page_blocks_products_order_idx" ON "home_page_blocks_products" USING btree ("_order");
  CREATE INDEX "home_page_blocks_products_parent_id_idx" ON "home_page_blocks_products" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_products_path_idx" ON "home_page_blocks_products" USING btree ("_path");
  CREATE INDEX "home_page_blocks_profiles_items_order_idx" ON "home_page_blocks_profiles_items" USING btree ("_order");
  CREATE INDEX "home_page_blocks_profiles_items_parent_id_idx" ON "home_page_blocks_profiles_items" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_profiles_order_idx" ON "home_page_blocks_profiles" USING btree ("_order");
  CREATE INDEX "home_page_blocks_profiles_parent_id_idx" ON "home_page_blocks_profiles" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_profiles_path_idx" ON "home_page_blocks_profiles" USING btree ("_path");
  CREATE INDEX "home_page_blocks_offers_order_idx" ON "home_page_blocks_offers" USING btree ("_order");
  CREATE INDEX "home_page_blocks_offers_parent_id_idx" ON "home_page_blocks_offers" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_offers_path_idx" ON "home_page_blocks_offers" USING btree ("_path");
  CREATE INDEX "home_page_blocks_process_steps_order_idx" ON "home_page_blocks_process_steps" USING btree ("_order");
  CREATE INDEX "home_page_blocks_process_steps_parent_id_idx" ON "home_page_blocks_process_steps" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_process_order_idx" ON "home_page_blocks_process" USING btree ("_order");
  CREATE INDEX "home_page_blocks_process_parent_id_idx" ON "home_page_blocks_process" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_process_path_idx" ON "home_page_blocks_process" USING btree ("_path");
  CREATE INDEX "home_page_blocks_calculators_order_idx" ON "home_page_blocks_calculators" USING btree ("_order");
  CREATE INDEX "home_page_blocks_calculators_parent_id_idx" ON "home_page_blocks_calculators" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_calculators_path_idx" ON "home_page_blocks_calculators" USING btree ("_path");
  CREATE INDEX "home_page_blocks_why_us_points_order_idx" ON "home_page_blocks_why_us_points" USING btree ("_order");
  CREATE INDEX "home_page_blocks_why_us_points_parent_id_idx" ON "home_page_blocks_why_us_points" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_why_us_order_idx" ON "home_page_blocks_why_us" USING btree ("_order");
  CREATE INDEX "home_page_blocks_why_us_parent_id_idx" ON "home_page_blocks_why_us" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_why_us_path_idx" ON "home_page_blocks_why_us" USING btree ("_path");
  CREATE INDEX "home_page_blocks_lenders_order_idx" ON "home_page_blocks_lenders" USING btree ("_order");
  CREATE INDEX "home_page_blocks_lenders_parent_id_idx" ON "home_page_blocks_lenders" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_lenders_path_idx" ON "home_page_blocks_lenders" USING btree ("_path");
  CREATE INDEX "home_page_blocks_testimonials_order_idx" ON "home_page_blocks_testimonials" USING btree ("_order");
  CREATE INDEX "home_page_blocks_testimonials_parent_id_idx" ON "home_page_blocks_testimonials" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_testimonials_path_idx" ON "home_page_blocks_testimonials" USING btree ("_path");
  CREATE INDEX "home_page_blocks_faqs_order_idx" ON "home_page_blocks_faqs" USING btree ("_order");
  CREATE INDEX "home_page_blocks_faqs_parent_id_idx" ON "home_page_blocks_faqs" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_faqs_path_idx" ON "home_page_blocks_faqs" USING btree ("_path");
  CREATE INDEX "home_page_blocks_blog_order_idx" ON "home_page_blocks_blog" USING btree ("_order");
  CREATE INDEX "home_page_blocks_blog_parent_id_idx" ON "home_page_blocks_blog" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_blog_path_idx" ON "home_page_blocks_blog" USING btree ("_path");
  CREATE INDEX "home_page_blocks_areas_order_idx" ON "home_page_blocks_areas" USING btree ("_order");
  CREATE INDEX "home_page_blocks_areas_parent_id_idx" ON "home_page_blocks_areas" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_areas_path_idx" ON "home_page_blocks_areas" USING btree ("_path");
  CREATE INDEX "home_page_blocks_cta_form_order_idx" ON "home_page_blocks_cta_form" USING btree ("_order");
  CREATE INDEX "home_page_blocks_cta_form_parent_id_idx" ON "home_page_blocks_cta_form" USING btree ("_parent_id");
  CREATE INDEX "home_page_blocks_cta_form_path_idx" ON "home_page_blocks_cta_form" USING btree ("_path");
  CREATE INDEX "home_page_meta_meta_image_idx" ON "home_page" USING btree ("meta_image_id");
  CREATE INDEX "home_page_rels_order_idx" ON "home_page_rels" USING btree ("order");
  CREATE INDEX "home_page_rels_parent_idx" ON "home_page_rels" USING btree ("parent_id");
  CREATE INDEX "home_page_rels_path_idx" ON "home_page_rels" USING btree ("path");
  CREATE INDEX "home_page_rels_loan_products_id_idx" ON "home_page_rels" USING btree ("loan_products_id");
  CREATE INDEX "_home_page_v_blocks_hero_order_idx" ON "_home_page_v_blocks_hero" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_hero_parent_id_idx" ON "_home_page_v_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_hero_path_idx" ON "_home_page_v_blocks_hero" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_trust_stats_order_idx" ON "_home_page_v_blocks_trust_stats" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_trust_stats_parent_id_idx" ON "_home_page_v_blocks_trust_stats" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_trust_stats_path_idx" ON "_home_page_v_blocks_trust_stats" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_products_order_idx" ON "_home_page_v_blocks_products" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_products_parent_id_idx" ON "_home_page_v_blocks_products" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_products_path_idx" ON "_home_page_v_blocks_products" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_profiles_items_order_idx" ON "_home_page_v_blocks_profiles_items" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_profiles_items_parent_id_idx" ON "_home_page_v_blocks_profiles_items" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_profiles_order_idx" ON "_home_page_v_blocks_profiles" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_profiles_parent_id_idx" ON "_home_page_v_blocks_profiles" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_profiles_path_idx" ON "_home_page_v_blocks_profiles" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_offers_order_idx" ON "_home_page_v_blocks_offers" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_offers_parent_id_idx" ON "_home_page_v_blocks_offers" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_offers_path_idx" ON "_home_page_v_blocks_offers" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_process_steps_order_idx" ON "_home_page_v_blocks_process_steps" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_process_steps_parent_id_idx" ON "_home_page_v_blocks_process_steps" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_process_order_idx" ON "_home_page_v_blocks_process" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_process_parent_id_idx" ON "_home_page_v_blocks_process" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_process_path_idx" ON "_home_page_v_blocks_process" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_calculators_order_idx" ON "_home_page_v_blocks_calculators" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_calculators_parent_id_idx" ON "_home_page_v_blocks_calculators" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_calculators_path_idx" ON "_home_page_v_blocks_calculators" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_why_us_points_order_idx" ON "_home_page_v_blocks_why_us_points" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_why_us_points_parent_id_idx" ON "_home_page_v_blocks_why_us_points" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_why_us_order_idx" ON "_home_page_v_blocks_why_us" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_why_us_parent_id_idx" ON "_home_page_v_blocks_why_us" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_why_us_path_idx" ON "_home_page_v_blocks_why_us" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_lenders_order_idx" ON "_home_page_v_blocks_lenders" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_lenders_parent_id_idx" ON "_home_page_v_blocks_lenders" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_lenders_path_idx" ON "_home_page_v_blocks_lenders" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_testimonials_order_idx" ON "_home_page_v_blocks_testimonials" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_testimonials_parent_id_idx" ON "_home_page_v_blocks_testimonials" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_testimonials_path_idx" ON "_home_page_v_blocks_testimonials" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_faqs_order_idx" ON "_home_page_v_blocks_faqs" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_faqs_parent_id_idx" ON "_home_page_v_blocks_faqs" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_faqs_path_idx" ON "_home_page_v_blocks_faqs" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_blog_order_idx" ON "_home_page_v_blocks_blog" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_blog_parent_id_idx" ON "_home_page_v_blocks_blog" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_blog_path_idx" ON "_home_page_v_blocks_blog" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_areas_order_idx" ON "_home_page_v_blocks_areas" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_areas_parent_id_idx" ON "_home_page_v_blocks_areas" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_areas_path_idx" ON "_home_page_v_blocks_areas" USING btree ("_path");
  CREATE INDEX "_home_page_v_blocks_cta_form_order_idx" ON "_home_page_v_blocks_cta_form" USING btree ("_order");
  CREATE INDEX "_home_page_v_blocks_cta_form_parent_id_idx" ON "_home_page_v_blocks_cta_form" USING btree ("_parent_id");
  CREATE INDEX "_home_page_v_blocks_cta_form_path_idx" ON "_home_page_v_blocks_cta_form" USING btree ("_path");
  CREATE INDEX "_home_page_v_version_meta_version_meta_image_idx" ON "_home_page_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_home_page_v_created_at_idx" ON "_home_page_v" USING btree ("created_at");
  CREATE INDEX "_home_page_v_updated_at_idx" ON "_home_page_v" USING btree ("updated_at");
  CREATE INDEX "_home_page_v_rels_order_idx" ON "_home_page_v_rels" USING btree ("order");
  CREATE INDEX "_home_page_v_rels_parent_idx" ON "_home_page_v_rels" USING btree ("parent_id");
  CREATE INDEX "_home_page_v_rels_path_idx" ON "_home_page_v_rels" USING btree ("path");
  CREATE INDEX "_home_page_v_rels_loan_products_id_idx" ON "_home_page_v_rels" USING btree ("loan_products_id");
  CREATE INDEX "about_page_photos_order_idx" ON "about_page_photos" USING btree ("_order");
  CREATE INDEX "about_page_photos_parent_id_idx" ON "about_page_photos" USING btree ("_parent_id");
  CREATE INDEX "about_page_photos_image_idx" ON "about_page_photos" USING btree ("image_id");
  CREATE INDEX "about_page_awards_order_idx" ON "about_page_awards" USING btree ("_order");
  CREATE INDEX "about_page_awards_parent_id_idx" ON "about_page_awards" USING btree ("_parent_id");
  CREATE INDEX "about_page_awards_image_idx" ON "about_page_awards" USING btree ("image_id");
  CREATE INDEX "about_page_videos_order_idx" ON "about_page_videos" USING btree ("_order");
  CREATE INDEX "about_page_videos_parent_id_idx" ON "about_page_videos" USING btree ("_parent_id");
  CREATE INDEX "about_page_meta_meta_image_idx" ON "about_page" USING btree ("meta_image_id");
  CREATE INDEX "_about_page_v_version_photos_order_idx" ON "_about_page_v_version_photos" USING btree ("_order");
  CREATE INDEX "_about_page_v_version_photos_parent_id_idx" ON "_about_page_v_version_photos" USING btree ("_parent_id");
  CREATE INDEX "_about_page_v_version_photos_image_idx" ON "_about_page_v_version_photos" USING btree ("image_id");
  CREATE INDEX "_about_page_v_version_awards_order_idx" ON "_about_page_v_version_awards" USING btree ("_order");
  CREATE INDEX "_about_page_v_version_awards_parent_id_idx" ON "_about_page_v_version_awards" USING btree ("_parent_id");
  CREATE INDEX "_about_page_v_version_awards_image_idx" ON "_about_page_v_version_awards" USING btree ("image_id");
  CREATE INDEX "_about_page_v_version_videos_order_idx" ON "_about_page_v_version_videos" USING btree ("_order");
  CREATE INDEX "_about_page_v_version_videos_parent_id_idx" ON "_about_page_v_version_videos" USING btree ("_parent_id");
  CREATE INDEX "_about_page_v_version_meta_version_meta_image_idx" ON "_about_page_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_about_page_v_created_at_idx" ON "_about_page_v" USING btree ("created_at");
  CREATE INDEX "_about_page_v_updated_at_idx" ON "_about_page_v" USING btree ("updated_at");
  CREATE INDEX "navigation_header_links_order_idx" ON "navigation_header_links" USING btree ("_order");
  CREATE INDEX "navigation_header_links_parent_id_idx" ON "navigation_header_links" USING btree ("_parent_id");
  CREATE INDEX "navigation_footer_columns_links_order_idx" ON "navigation_footer_columns_links" USING btree ("_order");
  CREATE INDEX "navigation_footer_columns_links_parent_id_idx" ON "navigation_footer_columns_links" USING btree ("_parent_id");
  CREATE INDEX "navigation_footer_columns_order_idx" ON "navigation_footer_columns" USING btree ("_order");
  CREATE INDEX "navigation_footer_columns_parent_id_idx" ON "navigation_footer_columns" USING btree ("_parent_id");
  CREATE INDEX "site_settings_contact_hours_order_idx" ON "site_settings_contact_hours" USING btree ("_order");
  CREATE INDEX "site_settings_contact_hours_parent_id_idx" ON "site_settings_contact_hours" USING btree ("_parent_id");
  CREATE INDEX "site_settings_stats_order_idx" ON "site_settings_stats" USING btree ("_order");
  CREATE INDEX "site_settings_stats_parent_id_idx" ON "site_settings_stats" USING btree ("_parent_id");
  CREATE INDEX "site_settings_business_business_logo_idx" ON "site_settings" USING btree ("business_logo_id");
  CREATE INDEX "_site_settings_v_version_contact_hours_order_idx" ON "_site_settings_v_version_contact_hours" USING btree ("_order");
  CREATE INDEX "_site_settings_v_version_contact_hours_parent_id_idx" ON "_site_settings_v_version_contact_hours" USING btree ("_parent_id");
  CREATE INDEX "_site_settings_v_version_stats_order_idx" ON "_site_settings_v_version_stats" USING btree ("_order");
  CREATE INDEX "_site_settings_v_version_stats_parent_id_idx" ON "_site_settings_v_version_stats" USING btree ("_parent_id");
  CREATE INDEX "_site_settings_v_version_business_version_business_logo_idx" ON "_site_settings_v" USING btree ("version_business_logo_id");
  CREATE INDEX "_site_settings_v_created_at_idx" ON "_site_settings_v" USING btree ("created_at");
  CREATE INDEX "_site_settings_v_updated_at_idx" ON "_site_settings_v" USING btree ("updated_at");
  CREATE INDEX "enquiry_form_steps_fields_options_order_idx" ON "enquiry_form_steps_fields_options" USING btree ("_order");
  CREATE INDEX "enquiry_form_steps_fields_options_parent_id_idx" ON "enquiry_form_steps_fields_options" USING btree ("_parent_id");
  CREATE INDEX "enquiry_form_steps_fields_order_idx" ON "enquiry_form_steps_fields" USING btree ("_order");
  CREATE INDEX "enquiry_form_steps_fields_parent_id_idx" ON "enquiry_form_steps_fields" USING btree ("_parent_id");
  CREATE INDEX "enquiry_form_steps_order_idx" ON "enquiry_form_steps" USING btree ("_order");
  CREATE INDEX "enquiry_form_steps_parent_id_idx" ON "enquiry_form_steps" USING btree ("_parent_id");
  CREATE INDEX "enquiry_form_notify_emails_order_idx" ON "enquiry_form_notify_emails" USING btree ("_order");
  CREATE INDEX "enquiry_form_notify_emails_parent_id_idx" ON "enquiry_form_notify_emails" USING btree ("_parent_id");
  CREATE INDEX "seo_settings_pages_order_idx" ON "seo_settings_pages" USING btree ("_order");
  CREATE INDEX "seo_settings_pages_parent_id_idx" ON "seo_settings_pages" USING btree ("_parent_id");
  CREATE INDEX "seo_settings_target_keywords_order_idx" ON "seo_settings_target_keywords" USING btree ("_order");
  CREATE INDEX "seo_settings_target_keywords_parent_id_idx" ON "seo_settings_target_keywords" USING btree ("_parent_id");
  CREATE INDEX "seo_settings_og_image_idx" ON "seo_settings" USING btree ("og_image_id");
  CREATE INDEX "crm_settings_lead_sources_order_idx" ON "crm_settings_lead_sources" USING btree ("_order");
  CREATE INDEX "crm_settings_lead_sources_parent_id_idx" ON "crm_settings_lead_sources" USING btree ("_parent_id");
  CREATE INDEX "crm_settings_whatsapp_templates_order_idx" ON "crm_settings_whatsapp_templates" USING btree ("_order");
  CREATE INDEX "crm_settings_whatsapp_templates_parent_id_idx" ON "crm_settings_whatsapp_templates" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "leads_notes" CASCADE;
  DROP TABLE "leads_activity" CASCADE;
  DROP TABLE "leads" CASCADE;
  DROP TABLE "posts" CASCADE;
  DROP TABLE "posts_texts" CASCADE;
  DROP TABLE "_posts_v" CASCADE;
  DROP TABLE "_posts_v_texts" CASCADE;
  DROP TABLE "categories" CASCADE;
  DROP TABLE "faqs" CASCADE;
  DROP TABLE "_faqs_v" CASCADE;
  DROP TABLE "testimonials" CASCADE;
  DROP TABLE "_testimonials_v" CASCADE;
  DROP TABLE "team" CASCADE;
  DROP TABLE "_team_v" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "cities_faqs" CASCADE;
  DROP TABLE "cities" CASCADE;
  DROP TABLE "_cities_v_version_faqs" CASCADE;
  DROP TABLE "_cities_v" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "loan_products_faqs" CASCADE;
  DROP TABLE "loan_products" CASCADE;
  DROP TABLE "loan_products_texts" CASCADE;
  DROP TABLE "loan_products_rels" CASCADE;
  DROP TABLE "_loan_products_v_version_faqs" CASCADE;
  DROP TABLE "_loan_products_v" CASCADE;
  DROP TABLE "_loan_products_v_texts" CASCADE;
  DROP TABLE "_loan_products_v_rels" CASCADE;
  DROP TABLE "lenders" CASCADE;
  DROP TABLE "_lenders_v" CASCADE;
  DROP TABLE "offers" CASCADE;
  DROP TABLE "_offers_v" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "enquiry_attempts" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "home_page_blocks_hero" CASCADE;
  DROP TABLE "home_page_blocks_trust_stats" CASCADE;
  DROP TABLE "home_page_blocks_products" CASCADE;
  DROP TABLE "home_page_blocks_profiles_items" CASCADE;
  DROP TABLE "home_page_blocks_profiles" CASCADE;
  DROP TABLE "home_page_blocks_offers" CASCADE;
  DROP TABLE "home_page_blocks_process_steps" CASCADE;
  DROP TABLE "home_page_blocks_process" CASCADE;
  DROP TABLE "home_page_blocks_calculators" CASCADE;
  DROP TABLE "home_page_blocks_why_us_points" CASCADE;
  DROP TABLE "home_page_blocks_why_us" CASCADE;
  DROP TABLE "home_page_blocks_lenders" CASCADE;
  DROP TABLE "home_page_blocks_testimonials" CASCADE;
  DROP TABLE "home_page_blocks_faqs" CASCADE;
  DROP TABLE "home_page_blocks_blog" CASCADE;
  DROP TABLE "home_page_blocks_areas" CASCADE;
  DROP TABLE "home_page_blocks_cta_form" CASCADE;
  DROP TABLE "home_page" CASCADE;
  DROP TABLE "home_page_rels" CASCADE;
  DROP TABLE "_home_page_v_blocks_hero" CASCADE;
  DROP TABLE "_home_page_v_blocks_trust_stats" CASCADE;
  DROP TABLE "_home_page_v_blocks_products" CASCADE;
  DROP TABLE "_home_page_v_blocks_profiles_items" CASCADE;
  DROP TABLE "_home_page_v_blocks_profiles" CASCADE;
  DROP TABLE "_home_page_v_blocks_offers" CASCADE;
  DROP TABLE "_home_page_v_blocks_process_steps" CASCADE;
  DROP TABLE "_home_page_v_blocks_process" CASCADE;
  DROP TABLE "_home_page_v_blocks_calculators" CASCADE;
  DROP TABLE "_home_page_v_blocks_why_us_points" CASCADE;
  DROP TABLE "_home_page_v_blocks_why_us" CASCADE;
  DROP TABLE "_home_page_v_blocks_lenders" CASCADE;
  DROP TABLE "_home_page_v_blocks_testimonials" CASCADE;
  DROP TABLE "_home_page_v_blocks_faqs" CASCADE;
  DROP TABLE "_home_page_v_blocks_blog" CASCADE;
  DROP TABLE "_home_page_v_blocks_areas" CASCADE;
  DROP TABLE "_home_page_v_blocks_cta_form" CASCADE;
  DROP TABLE "_home_page_v" CASCADE;
  DROP TABLE "_home_page_v_rels" CASCADE;
  DROP TABLE "about_page_photos" CASCADE;
  DROP TABLE "about_page_awards" CASCADE;
  DROP TABLE "about_page_videos" CASCADE;
  DROP TABLE "about_page" CASCADE;
  DROP TABLE "_about_page_v_version_photos" CASCADE;
  DROP TABLE "_about_page_v_version_awards" CASCADE;
  DROP TABLE "_about_page_v_version_videos" CASCADE;
  DROP TABLE "_about_page_v" CASCADE;
  DROP TABLE "navigation_header_links" CASCADE;
  DROP TABLE "navigation_footer_columns_links" CASCADE;
  DROP TABLE "navigation_footer_columns" CASCADE;
  DROP TABLE "navigation" CASCADE;
  DROP TABLE "site_settings_contact_hours" CASCADE;
  DROP TABLE "site_settings_stats" CASCADE;
  DROP TABLE "site_settings" CASCADE;
  DROP TABLE "_site_settings_v_version_contact_hours" CASCADE;
  DROP TABLE "_site_settings_v_version_stats" CASCADE;
  DROP TABLE "_site_settings_v" CASCADE;
  DROP TABLE "enquiry_form_steps_fields_options" CASCADE;
  DROP TABLE "enquiry_form_steps_fields" CASCADE;
  DROP TABLE "enquiry_form_steps" CASCADE;
  DROP TABLE "enquiry_form_notify_emails" CASCADE;
  DROP TABLE "enquiry_form" CASCADE;
  DROP TABLE "calculators" CASCADE;
  DROP TABLE "seo_settings_pages" CASCADE;
  DROP TABLE "seo_settings_target_keywords" CASCADE;
  DROP TABLE "seo_settings" CASCADE;
  DROP TABLE "crm_settings_lead_sources" CASCADE;
  DROP TABLE "crm_settings_whatsapp_templates" CASCADE;
  DROP TABLE "crm_settings" CASCADE;
  DROP TYPE "public"."enum_leads_stage";
  DROP TYPE "public"."enum_leads_priority";
  DROP TYPE "public"."enum_posts_status";
  DROP TYPE "public"."enum__posts_v_version_status";
  DROP TYPE "public"."enum_faqs_group";
  DROP TYPE "public"."enum_faqs_status";
  DROP TYPE "public"."enum__faqs_v_version_group";
  DROP TYPE "public"."enum__faqs_v_version_status";
  DROP TYPE "public"."enum_testimonials_status";
  DROP TYPE "public"."enum__testimonials_v_version_status";
  DROP TYPE "public"."enum_team_status";
  DROP TYPE "public"."enum__team_v_version_status";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum_cities_tier";
  DROP TYPE "public"."enum_cities_status";
  DROP TYPE "public"."enum__cities_v_version_tier";
  DROP TYPE "public"."enum__cities_v_version_status";
  DROP TYPE "public"."enum_loan_products_icon";
  DROP TYPE "public"."enum_loan_products_status";
  DROP TYPE "public"."enum__loan_products_v_version_icon";
  DROP TYPE "public"."enum__loan_products_v_version_status";
  DROP TYPE "public"."enum_lenders_type";
  DROP TYPE "public"."enum_lenders_status";
  DROP TYPE "public"."enum__lenders_v_version_type";
  DROP TYPE "public"."enum__lenders_v_version_status";
  DROP TYPE "public"."enum_offers_status";
  DROP TYPE "public"."enum__offers_v_version_status";
  DROP TYPE "public"."enum_users_role";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_enquiry_form_steps_fields_type";
  DROP TYPE "public"."enum_enquiry_form_steps_fields_maps_to";
  DROP TYPE "public"."enum_enquiry_form_steps_fields_width";
  DROP TYPE "public"."enum_seo_settings_pages_path";`)
}
