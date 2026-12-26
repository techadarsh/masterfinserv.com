import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Rows that still hold the retired icon would stop the type change below.
  await db.execute(sql`
   UPDATE "loan_products" SET "icon" = 'other' WHERE "icon" = 'two-wheeler-loan';
  UPDATE "_loan_products_v" SET "version_icon" = 'other' WHERE "version_icon" = 'two-wheeler-loan';
  -- The brand was spelled wrongly. Also in texts the owner has edited, which the seed leaves alone.
  -- An entry without a slug of its own is known by its title, so the seed has to find it under the new one.
  UPDATE "faqs" SET "slug" = replace("slug", 'finserve', 'finserv');
  UPDATE "_faqs_v" SET "version_slug" = replace("version_slug", 'finserve', 'finserv');
  UPDATE "payload_kv" SET "key" = replace("key", 'finserve', 'finserv') WHERE "key" LIKE 'seed:%';
  UPDATE "site_settings" SET "business_name" = replace("business_name", 'FinServe', 'FinServ'), "contact_default_message" = replace("contact_default_message", 'FinServe', 'FinServ'), "compliance_disclaimer" = replace("compliance_disclaimer", 'FinServe', 'FinServ');
  UPDATE "enquiry_form" SET "consent_text" = replace("consent_text", 'FinServe', 'FinServ'), "auto_reply" = replace("auto_reply", 'FinServe', 'FinServ');
  UPDATE "seo_settings" SET "title_template" = replace("title_template", 'FinServe', 'FinServ'), "default_title" = replace("default_title", 'FinServe', 'FinServ');
  UPDATE "crm_settings_whatsapp_templates" SET "message" = replace("message", 'FinServe', 'FinServ');`)
  await db.execute(sql`
   ALTER TABLE "loan_products" ALTER COLUMN "icon" SET DATA TYPE text;
  ALTER TABLE "loan_products" ALTER COLUMN "icon" SET DEFAULT 'other'::text;
  DROP TYPE "public"."enum_loan_products_icon";
  CREATE TYPE "public"."enum_loan_products_icon" AS ENUM('personal-loan', 'business-loan', 'loan-against-property', 'doctor-loan', 'home-loan', 'car-loan', 'education-loan', 'gold-loan', 'balance-transfer', 'working-capital', 'machinery-loan', 'credit-card', 'other');
  ALTER TABLE "loan_products" ALTER COLUMN "icon" SET DEFAULT 'other'::"public"."enum_loan_products_icon";
  ALTER TABLE "loan_products" ALTER COLUMN "icon" SET DATA TYPE "public"."enum_loan_products_icon" USING "icon"::"public"."enum_loan_products_icon";
  ALTER TABLE "_loan_products_v" ALTER COLUMN "version_icon" SET DATA TYPE text;
  ALTER TABLE "_loan_products_v" ALTER COLUMN "version_icon" SET DEFAULT 'other'::text;
  DROP TYPE "public"."enum__loan_products_v_version_icon";
  CREATE TYPE "public"."enum__loan_products_v_version_icon" AS ENUM('personal-loan', 'business-loan', 'loan-against-property', 'doctor-loan', 'home-loan', 'car-loan', 'education-loan', 'gold-loan', 'balance-transfer', 'working-capital', 'machinery-loan', 'credit-card', 'other');
  ALTER TABLE "_loan_products_v" ALTER COLUMN "version_icon" SET DEFAULT 'other'::"public"."enum__loan_products_v_version_icon";
  ALTER TABLE "_loan_products_v" ALTER COLUMN "version_icon" SET DATA TYPE "public"."enum__loan_products_v_version_icon" USING "version_icon"::"public"."enum__loan_products_v_version_icon";
  ALTER TABLE "site_settings" ALTER COLUMN "business_name" SET DEFAULT 'Master FinServ';
  ALTER TABLE "_site_settings_v" ALTER COLUMN "version_business_name" SET DEFAULT 'Master FinServ';
  ALTER TABLE "enquiry_form" ALTER COLUMN "consent_text" SET DEFAULT 'I am 18 or older. I agree that Master FinServ may collect the details in this form, contact me by phone, SMS, WhatsApp and email about this loan enquiry, and share them with lenders on its partner list to check eligibility. I have read the Privacy Policy and Terms. I can withdraw consent at any time.';
  ALTER TABLE "calculators" ALTER COLUMN "emi_amount_min" SET DEFAULT 100000;
  ALTER TABLE "calculators" ALTER COLUMN "emi_amount_max" SET DEFAULT 150000000;
  ALTER TABLE "calculators" ALTER COLUMN "emi_rate_default" SET DEFAULT 9.99;
  ALTER TABLE "calculators" ALTER COLUMN "eligibility_rate_default" SET DEFAULT 9.99;
  ALTER TABLE "calculators" ALTER COLUMN "balance_transfer_amount_max" SET DEFAULT 150000000;
  ALTER TABLE "seo_settings" ALTER COLUMN "title_template" SET DEFAULT '%s | Master FinServ';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_loan_products_icon" ADD VALUE 'two-wheeler-loan' BEFORE 'education-loan';
  ALTER TYPE "public"."enum__loan_products_v_version_icon" ADD VALUE 'two-wheeler-loan' BEFORE 'education-loan';
  ALTER TABLE "site_settings" ALTER COLUMN "business_name" SET DEFAULT 'Master FinServe';
  ALTER TABLE "_site_settings_v" ALTER COLUMN "version_business_name" SET DEFAULT 'Master FinServe';
  ALTER TABLE "enquiry_form" ALTER COLUMN "consent_text" SET DEFAULT 'I am 18 or older. I agree that Master FinServe may collect the details in this form, contact me by phone, SMS, WhatsApp and email about this loan enquiry, and share them with lenders on its partner list to check eligibility. I have read the Privacy Policy and Terms. I can withdraw consent at any time.';
  ALTER TABLE "calculators" ALTER COLUMN "emi_amount_min" SET DEFAULT 50000;
  ALTER TABLE "calculators" ALTER COLUMN "emi_amount_max" SET DEFAULT 50000000;
  ALTER TABLE "calculators" ALTER COLUMN "emi_rate_default" SET DEFAULT 13;
  ALTER TABLE "calculators" ALTER COLUMN "eligibility_rate_default" SET DEFAULT 13;
  ALTER TABLE "calculators" ALTER COLUMN "balance_transfer_amount_max" SET DEFAULT 50000000;
  ALTER TABLE "seo_settings" ALTER COLUMN "title_template" SET DEFAULT '%s | Master FinServe';`)
}
