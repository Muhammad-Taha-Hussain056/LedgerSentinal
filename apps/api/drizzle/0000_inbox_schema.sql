CREATE TYPE "public"."ingestion_status" AS ENUM('PENDING', 'COMPLETED', 'IGNORED', 'FAILED');--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" varchar(32) NOT NULL,
	"provider_event_id" varchar(255) NOT NULL,
	"event_type" varchar(64) NOT NULL,
	"payload" jsonb NOT NULL,
	"payload_hash" varchar(64) NOT NULL,
	"status" "ingestion_status" DEFAULT 'PENDING' NOT NULL,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"processing_version" bigint DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error_code" varchar(64),
	"processed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "webhook_events_provider_check" CHECK ("webhook_events"."provider" = 'simulator'),
	CONSTRAINT "webhook_events_event_id_check" CHECK ("webhook_events"."provider_event_id" <> '' AND "webhook_events"."provider_event_id" !~ '^[[:space:]]|[[:space:]]$'),
	CONSTRAINT "webhook_events_event_type_check" CHECK ("webhook_events"."event_type" <> '' AND "webhook_events"."event_type" !~ '^[[:space:]]|[[:space:]]$'),
	CONSTRAINT "webhook_events_payload_object_check" CHECK (jsonb_typeof("webhook_events"."payload") = 'object'),
	CONSTRAINT "webhook_events_payload_hash_check" CHECK ("webhook_events"."payload_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "webhook_events_attempt_count_check" CHECK ("webhook_events"."attempt_count" >= 0),
	CONSTRAINT "webhook_events_processing_version_check" CHECK ("webhook_events"."processing_version" >= 0),
	CONSTRAINT "webhook_events_error_code_check" CHECK ("webhook_events"."last_error_code" IS NULL OR ("webhook_events"."last_error_code" <> '' AND "webhook_events"."last_error_code" !~ '^[[:space:]]|[[:space:]]$')),
	CONSTRAINT "webhook_events_finite_timestamps_check" CHECK (isfinite("webhook_events"."next_attempt_at") AND isfinite("webhook_events"."created_at") AND isfinite("webhook_events"."updated_at") AND ("webhook_events"."processed_at" IS NULL OR isfinite("webhook_events"."processed_at")))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "webhook_events_provider_event_unique" ON "webhook_events" USING btree ("provider","provider_event_id");--> statement-breakpoint
CREATE INDEX "webhook_events_due_idx" ON "webhook_events" USING btree ("status","next_attempt_at","created_at","id");--> statement-breakpoint
CREATE INDEX "webhook_events_created_idx" ON "webhook_events" USING btree ("created_at","id");