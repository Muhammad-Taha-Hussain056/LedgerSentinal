CREATE TYPE "public"."account_type" AS ENUM('ASSET', 'LIABILITY');--> statement-breakpoint
CREATE TYPE "public"."journal_kind" AS ENUM('PAYMENT', 'REVERSAL');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(64) NOT NULL,
	"name" varchar(255) NOT NULL,
	"type" "account_type" NOT NULL,
	"currency" varchar(3) DEFAULT 'USD' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_code_type_check" CHECK (("accounts"."code" = 'BANK_USD' AND "accounts"."type" = 'ASSET') OR ("accounts"."code" = 'UNAPPLIED_RECEIPTS_USD' AND "accounts"."type" = 'LIABILITY')),
	CONSTRAINT "accounts_name_check" CHECK ("accounts"."name" <> '' AND "accounts"."name" !~ '^[[:space:]]|[[:space:]]$'),
	CONSTRAINT "accounts_currency_check" CHECK ("accounts"."currency" = 'USD'),
	CONSTRAINT "accounts_created_finite_check" CHECK (isfinite("accounts"."created_at"))
);
--> statement-breakpoint
CREATE TABLE "journal_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "journal_kind" NOT NULL,
	"source_event_id" uuid,
	"external_payment_id" varchar(255),
	"reversal_of_id" uuid,
	"amount" numeric NOT NULL,
	"currency" varchar(3) DEFAULT 'USD' NOT NULL,
	"payment_reference" varchar(255),
	"payer_name" varchar(255),
	"settled_at" timestamp with time zone NOT NULL,
	"reversal_reason" varchar(1000),
	"actor_id" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_entries_kind_fields_check" CHECK (("journal_entries"."kind" = 'PAYMENT' AND "journal_entries"."source_event_id" IS NOT NULL AND "journal_entries"."external_payment_id" IS NOT NULL AND "journal_entries"."reversal_of_id" IS NULL AND "journal_entries"."reversal_reason" IS NULL) OR ("journal_entries"."kind" = 'REVERSAL' AND "journal_entries"."source_event_id" IS NULL AND "journal_entries"."external_payment_id" IS NULL AND "journal_entries"."reversal_of_id" IS NOT NULL AND "journal_entries"."reversal_reason" IS NOT NULL)),
	CONSTRAINT "journal_entries_non_self_reversal_check" CHECK ("journal_entries"."reversal_of_id" IS NULL OR "journal_entries"."reversal_of_id" <> "journal_entries"."id"),
	CONSTRAINT "journal_entries_amount_check" CHECK ("journal_entries"."amount"::text NOT IN ('NaN', 'Infinity', '-Infinity') AND "journal_entries"."amount" > 0 AND "journal_entries"."amount" <= 9999999999999999.99 AND scale("journal_entries"."amount") <= 2),
	CONSTRAINT "journal_entries_currency_check" CHECK ("journal_entries"."currency" = 'USD'),
	CONSTRAINT "journal_entries_external_payment_check" CHECK ("journal_entries"."external_payment_id" IS NULL OR ("journal_entries"."external_payment_id" <> '' AND "journal_entries"."external_payment_id" !~ '^[[:space:]]|[[:space:]]$')),
	CONSTRAINT "journal_entries_reference_check" CHECK ("journal_entries"."payment_reference" IS NULL OR ("journal_entries"."payment_reference" <> '' AND "journal_entries"."payment_reference" !~ '^[[:space:]]|[[:space:]]$')),
	CONSTRAINT "journal_entries_payer_check" CHECK ("journal_entries"."payer_name" IS NULL OR ("journal_entries"."payer_name" <> '' AND "journal_entries"."payer_name" !~ '^[[:space:]]|[[:space:]]$')),
	CONSTRAINT "journal_entries_reason_check" CHECK ("journal_entries"."reversal_reason" IS NULL OR ("journal_entries"."reversal_reason" <> '' AND "journal_entries"."reversal_reason" !~ '^[[:space:]]|[[:space:]]$')),
	CONSTRAINT "journal_entries_actor_check" CHECK ("journal_entries"."actor_id" IN ('simulator', 'demo-operator')),
	CONSTRAINT "journal_entries_finite_timestamps_check" CHECK (isfinite("journal_entries"."settled_at") AND isfinite("journal_entries"."created_at"))
);
--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_source_event_id_webhook_events_id_fk" FOREIGN KEY ("source_event_id") REFERENCES "public"."webhook_events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_reversal_of_id_journal_entries_id_fk" FOREIGN KEY ("reversal_of_id") REFERENCES "public"."journal_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_code_unique" ON "accounts" USING btree ("code");--> statement-breakpoint
CREATE INDEX "accounts_created_idx" ON "accounts" USING btree ("created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_source_event_unique" ON "journal_entries" USING btree ("source_event_id") WHERE "journal_entries"."source_event_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_external_payment_unique" ON "journal_entries" USING btree ("external_payment_id") WHERE "journal_entries"."kind" = 'PAYMENT' AND "journal_entries"."external_payment_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_reversal_of_unique" ON "journal_entries" USING btree ("reversal_of_id") WHERE "journal_entries"."reversal_of_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "journal_entries_created_idx" ON "journal_entries" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "journal_entries_kind_created_idx" ON "journal_entries" USING btree ("kind","created_at","id");--> statement-breakpoint
CREATE INDEX "journal_entries_candidates_idx" ON "journal_entries" USING btree ("currency","amount","settled_at","id");