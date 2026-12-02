CREATE TABLE "postings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"journal_entry_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"amount" numeric NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "postings_amount_check" CHECK ("postings"."amount"::text NOT IN ('NaN', 'Infinity', '-Infinity') AND "postings"."amount" <> 0 AND abs("postings"."amount") <= 9999999999999999.99 AND scale("postings"."amount") <= 2),
	CONSTRAINT "postings_created_finite_check" CHECK (isfinite("postings"."created_at"))
);
--> statement-breakpoint
ALTER TABLE "postings" ADD CONSTRAINT "postings_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postings" ADD CONSTRAINT "postings_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "postings_journal_account_unique" ON "postings" USING btree ("journal_entry_id","account_id");--> statement-breakpoint
CREATE INDEX "postings_account_created_idx" ON "postings" USING btree ("account_id","created_at","id");--> statement-breakpoint
CREATE INDEX "postings_created_idx" ON "postings" USING btree ("created_at","id");