CREATE TYPE "public"."movement_type" AS ENUM('receipt', 'issue', 'return', 'transfer', 'adjustment');--> statement-breakpoint
CREATE TYPE "public"."service_type" AS ENUM('cleaning', 'diagnosis', 'repair', 'replacement', 'installation');--> statement-breakpoint
CREATE TYPE "public"."ticket_event_type" AS ENUM('opened', 'first_response', 'in_progress', 'resolved', 'reopened', 'comment');--> statement-breakpoint
CREATE TYPE "public"."ticket_priority" AS ENUM('low', 'normal', 'high', 'urgent');--> statement-breakpoint
CREATE TABLE "asset_parts" (
	"id" serial PRIMARY KEY NOT NULL,
	"installed_by_movement_id" integer NOT NULL,
	"serial_number" text,
	"removed_by_service_event_id" integer
);
--> statement-breakpoint
CREATE TABLE "device_credentials" (
	"id" serial PRIMARY KEY NOT NULL,
	"asset_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "device_credentials_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "device_reports" (
	"report_id" uuid PRIMARY KEY NOT NULL,
	"asset_id" integer NOT NULL,
	"collected_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"hostname" text,
	"os_name" text,
	"os_version" text,
	"cpu_model" text,
	"total_ram_bytes" bigint,
	"system_drive_free_bytes" bigint,
	"disk_health" text,
	"hardware_details" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"base_unit" text NOT NULL,
	"track_serial" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "products_sku_unique" UNIQUE("sku")
);
--> statement-breakpoint
CREATE TABLE "service_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"asset_id" integer NOT NULL,
	"ticket_id" integer,
	"technician_id" integer NOT NULL,
	"event_type" "service_type" NOT NULL,
	"notes" text NOT NULL,
	"performed_at" timestamp with time zone NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_levels" (
	"location_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"reorder_at" numeric(14, 3) NOT NULL,
	CONSTRAINT "stock_levels_location_id_product_id_pk" PRIMARY KEY("location_id","product_id"),
	CONSTRAINT "stock_levels_threshold" CHECK ("stock_levels"."reorder_at" >= 0)
);
--> statement-breakpoint
CREATE TABLE "stock_locations" (
	"id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "stock_locations_branch_name" UNIQUE("branch_id","name")
);
--> statement-breakpoint
CREATE TABLE "stock_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"receipt_line_id" integer NOT NULL,
	"from_location_id" integer,
	"to_location_id" integer,
	"service_event_id" integer,
	"recorded_by" integer NOT NULL,
	"movement_type" "movement_type" NOT NULL,
	"quantity" numeric(14, 3) NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"note" text,
	CONSTRAINT "stock_movements_positive" CHECK ("stock_movements"."quantity" > 0),
	CONSTRAINT "stock_movements_route" CHECK (case "stock_movements"."movement_type"
		when 'transfer' then "stock_movements"."from_location_id" is not null and "stock_movements"."to_location_id" is not null and "stock_movements"."from_location_id" <> "stock_movements"."to_location_id"
		when 'issue' then "stock_movements"."from_location_id" is not null and "stock_movements"."to_location_id" is null and "stock_movements"."service_event_id" is not null
		when 'adjustment' then num_nonnulls("stock_movements"."from_location_id", "stock_movements"."to_location_id") = 1 and "stock_movements"."note" is not null
		else "stock_movements"."from_location_id" is null and "stock_movements"."to_location_id" is not null end)
);
--> statement-breakpoint
CREATE TABLE "stock_receipt_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"receipt_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"quantity" numeric(14, 3) NOT NULL,
	"unit_cost" numeric(18, 2),
	"warranty_months" integer,
	CONSTRAINT "stock_receipt_lines_quantity" CHECK ("stock_receipt_lines"."quantity" > 0),
	CONSTRAINT "stock_receipt_lines_cost" CHECK ("stock_receipt_lines"."unit_cost" >= 0),
	CONSTRAINT "stock_receipt_lines_warranty" CHECK ("stock_receipt_lines"."warranty_months" >= 0)
);
--> statement-breakpoint
CREATE TABLE "stock_receipts" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_id" integer,
	"invoice_ref" text,
	"received_on" date NOT NULL,
	"currency_code" text DEFAULT 'IDR' NOT NULL,
	CONSTRAINT "stock_receipts_currency" CHECK ("stock_receipts"."currency_code" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
CREATE TABLE "ticket_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"ticket_id" integer NOT NULL,
	"actor_id" integer NOT NULL,
	"event_type" "ticket_event_type" NOT NULL,
	"note" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" serial PRIMARY KEY NOT NULL,
	"asset_id" integer NOT NULL,
	"reporter_id" integer NOT NULL,
	"assignee_id" integer,
	"issue" text NOT NULL,
	"priority" "ticket_priority" DEFAULT 'normal' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tickets_asset_id_pair" UNIQUE("asset_id","id")
);
--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "asset_parts" ADD CONSTRAINT "asset_parts_installed_by_movement_id_stock_movements_id_fk" FOREIGN KEY ("installed_by_movement_id") REFERENCES "public"."stock_movements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_parts" ADD CONSTRAINT "asset_parts_removed_by_service_event_id_service_events_id_fk" FOREIGN KEY ("removed_by_service_event_id") REFERENCES "public"."service_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_credentials" ADD CONSTRAINT "device_credentials_asset_id_assets_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("asset_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_reports" ADD CONSTRAINT "device_reports_asset_id_assets_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("asset_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_events" ADD CONSTRAINT "service_events_asset_id_assets_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("asset_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_events" ADD CONSTRAINT "service_events_technician_id_users_user_id_fk" FOREIGN KEY ("technician_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_events" ADD CONSTRAINT "service_events_asset_id_ticket_id_tickets_asset_id_id_fk" FOREIGN KEY ("asset_id","ticket_id") REFERENCES "public"."tickets"("asset_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_levels" ADD CONSTRAINT "stock_levels_location_id_stock_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."stock_locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_levels" ADD CONSTRAINT "stock_levels_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_branch_id_branch_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_receipt_line_id_stock_receipt_lines_id_fk" FOREIGN KEY ("receipt_line_id") REFERENCES "public"."stock_receipt_lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_from_location_id_stock_locations_id_fk" FOREIGN KEY ("from_location_id") REFERENCES "public"."stock_locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_to_location_id_stock_locations_id_fk" FOREIGN KEY ("to_location_id") REFERENCES "public"."stock_locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_service_event_id_service_events_id_fk" FOREIGN KEY ("service_event_id") REFERENCES "public"."service_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_recorded_by_users_user_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_receipt_lines" ADD CONSTRAINT "stock_receipt_lines_receipt_id_stock_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."stock_receipts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_receipt_lines" ADD CONSTRAINT "stock_receipt_lines_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_receipts" ADD CONSTRAINT "stock_receipts_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_events" ADD CONSTRAINT "ticket_events_ticket_id_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_events" ADD CONSTRAINT "ticket_events_actor_id_users_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_asset_id_assets_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("asset_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_reporter_id_users_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_assignee_id_users_user_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "device_reports_asset_time_idx" ON "device_reports" USING btree ("asset_id","collected_at");--> statement-breakpoint
CREATE INDEX "service_events_history_idx" ON "service_events" USING btree ("asset_id","performed_at");--> statement-breakpoint
CREATE INDEX "stock_movements_batch_idx" ON "stock_movements" USING btree ("receipt_line_id");--> statement-breakpoint
CREATE INDEX "stock_movements_service_idx" ON "stock_movements" USING btree ("service_event_id");--> statement-breakpoint
CREATE INDEX "ticket_events_history_idx" ON "ticket_events" USING btree ("ticket_id","occurred_at","id");