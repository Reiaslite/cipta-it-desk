import { sql } from 'drizzle-orm';
import {
	pgTable,
	serial,
	integer,
	text,
	boolean,
	timestamp,
	pgEnum,
	bigint,
	uuid,
	jsonb,
	date,
	numeric,
	index,
	unique,
	check,
	primaryKey,
	foreignKey
} from 'drizzle-orm/pg-core';

// 1. Branch
export const branch = pgTable('branch', {
	branchId: serial('branch_id').primaryKey(),
	code: text('code').notNull().unique(),
	name: text('name').notNull(),
	isActive: boolean('is_active').notNull().default(true),

	// Timestamps
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date())
});

// 2. users (linked to branch)
export const userRole = pgEnum('user_role', [
	'super_admin',
	'accounting',
	'admin',
	'auditor',
	'manager',
	'intern',
	'operator',
	'owner',
	'sales'
]);

export const users = pgTable('users', {
	userId: serial('user_id').primaryKey(),
	branchId: integer('branch_id')
		.notNull()
		.references(() => branch.branchId, { onDelete: 'restrict' }),
	username: text('username').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	fullName: text('full_name').notNull(),
	role: userRole('role').notNull().default('sales'),
	isActive: boolean('is_active').notNull(),

	// Timestamps
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date())
});

export const sessions = pgTable(
	'sessions',
	{
		sessionId: uuid('session_id').defaultRandom().primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.userId, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		revoked: boolean('revoked').notNull().default(false),
		deviceType: text('device_type'),
		deviceName: text('device_name'),
		platform: text('platform'),
		lastActivity: timestamp('last_activity', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('sessions_user_active_idx').on(t.userId, t.revoked, t.expiresAt)]
);

// 3. assets (linked to branch and assigned user)
export const assetStatus = pgEnum('asset_status', ['active', 'in_repair', 'spare', 'retired']);

export const assets = pgTable('assets', {
	assetId: serial('asset_id').primaryKey(),
	assetTag: text('asset_tag').notNull().unique(),
	branchId: integer('branch_id')
		.notNull()
		.references(() => branch.branchId, { onDelete: 'restrict' }),
	assignedTo: integer('assigned_to').references(() => users.userId, { onDelete: 'set null' }),
	locationNote: text('location_note'),
	status: assetStatus('status').notNull().default('active'),

	// Timestamps
	retiredAt: timestamp('retired_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date())
});

// Device enrollment and append-only hardware snapshots.
const instant = (name: string) => timestamp(name, { withTimezone: true });
const quantity = (name: string) => numeric(name, { precision: 14, scale: 3 });

export const deviceCredentials = pgTable('device_credentials', {
	id: serial('id').primaryKey(),
	assetId: integer('asset_id')
		.notNull()
		.references(() => assets.assetId),
	tokenHash: text('token_hash').notNull().unique(),
	issuedAt: instant('issued_at').notNull().defaultNow(),
	revokedAt: instant('revoked_at')
});

export const deviceReports = pgTable(
	'device_reports',
	{
		// Generated on the device and reused on retry.
		reportId: uuid('report_id').primaryKey(),
		assetId: integer('asset_id')
			.notNull()
			.references(() => assets.assetId),
		collectedAt: instant('collected_at').notNull(),
		receivedAt: instant('received_at').notNull().defaultNow(),
		hostname: text('hostname'),
		osName: text('os_name'),
		osVersion: text('os_version'),
		cpuModel: text('cpu_model'),
		totalRamBytes: bigint('total_ram_bytes', { mode: 'number' }),
		systemDriveFreeBytes: bigint('system_drive_free_bytes', { mode: 'number' }),
		diskHealth: text('disk_health'),
		hardwareDetails: jsonb('hardware_details')
			.$type<Record<string, unknown>>()
			.notNull()
			.default({})
	},
	(t) => [index('device_reports_asset_time_idx').on(t.assetId, t.collectedAt)]
);

// Tickets and service history. Current ticket status comes from its latest status event.
export const ticketPriority = pgEnum('ticket_priority', ['low', 'normal', 'high', 'urgent']);
export const ticketEventType = pgEnum('ticket_event_type', [
	'opened',
	'first_response',
	'in_progress',
	'resolved',
	'reopened',
	'comment'
]);
export const tickets = pgTable(
	'tickets',
	{
		id: serial('id').primaryKey(),
		assetId: integer('asset_id')
			.notNull()
			.references(() => assets.assetId),
		reporterId: integer('reporter_id')
			.notNull()
			.references(() => users.userId),
		assigneeId: integer('assignee_id').references(() => users.userId),
		issue: text('issue').notNull(),
		priority: ticketPriority('priority').notNull().default('normal'),
		createdAt: instant('created_at').notNull().defaultNow()
	},
	(t) => [unique('tickets_asset_id_pair').on(t.assetId, t.id)]
);

export const ticketEvents = pgTable(
	'ticket_events',
	{
		id: serial('id').primaryKey(),
		ticketId: integer('ticket_id')
			.notNull()
			.references(() => tickets.id),
		actorId: integer('actor_id')
			.notNull()
			.references(() => users.userId),
		eventType: ticketEventType('event_type').notNull(),
		note: text('note'),
		occurredAt: instant('occurred_at').notNull().defaultNow()
	},
	(t) => [index('ticket_events_history_idx').on(t.ticketId, t.occurredAt, t.id)]
);

export const serviceType = pgEnum('service_type', [
	'cleaning',
	'diagnosis',
	'repair',
	'replacement',
	'installation'
]);
export const serviceEvents = pgTable(
	'service_events',
	{
		id: serial('id').primaryKey(),
		assetId: integer('asset_id')
			.notNull()
			.references(() => assets.assetId),
		ticketId: integer('ticket_id'),
		technicianId: integer('technician_id')
			.notNull()
			.references(() => users.userId),
		eventType: serviceType('event_type').notNull(),
		notes: text('notes').notNull(),
		performedAt: instant('performed_at').notNull(),
		recordedAt: instant('recorded_at').notNull().defaultNow()
	},
	(t) => [
		foreignKey({ columns: [t.assetId, t.ticketId], foreignColumns: [tickets.assetId, tickets.id] }),
		index('service_events_history_idx').on(t.assetId, t.performedAt)
	]
);

// Inventory catalog and purchasing. Each receipt line identifies one product batch.
export const products = pgTable('products', {
	id: serial('id').primaryKey(),
	sku: text('sku').notNull().unique(),
	name: text('name').notNull(),
	baseUnit: text('base_unit').notNull(),
	trackSerial: boolean('track_serial').notNull().default(false),
	isActive: boolean('is_active').notNull().default(true)
});

export const stockLocations = pgTable(
	'stock_locations',
	{
		id: serial('id').primaryKey(),
		branchId: integer('branch_id')
			.notNull()
			.references(() => branch.branchId),
		name: text('name').notNull()
	},
	(t) => [unique('stock_locations_branch_name').on(t.branchId, t.name)]
);

export const stockLevels = pgTable(
	'stock_levels',
	{
		locationId: integer('location_id')
			.notNull()
			.references(() => stockLocations.id),
		productId: integer('product_id')
			.notNull()
			.references(() => products.id),
		reorderAt: quantity('reorder_at').notNull()
	},
	(t) => [
		primaryKey({ columns: [t.locationId, t.productId] }),
		check('stock_levels_threshold', sql`${t.reorderAt} >= 0`)
	]
);

export const vendors = pgTable('vendors', {
	id: serial('id').primaryKey(),
	name: text('name').notNull()
});

export const stockReceipts = pgTable(
	'stock_receipts',
	{
		id: serial('id').primaryKey(),
		vendorId: integer('vendor_id').references(() => vendors.id), // May be unknown for opening stock.
		invoiceRef: text('invoice_ref'),
		receivedOn: date('received_on').notNull(),
		currencyCode: text('currency_code').notNull().default('IDR')
	},
	(t) => [check('stock_receipts_currency', sql`${t.currencyCode} ~ '^[A-Z]{3}$'`)]
);

export const stockReceiptLines = pgTable(
	'stock_receipt_lines',
	{
		id: serial('id').primaryKey(),
		receiptId: integer('receipt_id')
			.notNull()
			.references(() => stockReceipts.id),
		productId: integer('product_id')
			.notNull()
			.references(() => products.id),
		quantity: quantity('quantity').notNull(),
		unitCost: numeric('unit_cost', { precision: 18, scale: 2 }),
		warrantyMonths: integer('warranty_months')
	},
	(t) => [
		check('stock_receipt_lines_quantity', sql`${t.quantity} > 0`),
		check('stock_receipt_lines_cost', sql`${t.unitCost} >= 0`),
		check('stock_receipt_lines_warranty', sql`${t.warrantyMonths} >= 0`)
	]
);

// Balance is the sum entering a location minus the sum leaving it.
// A movement inherits product, cost and warranty from its batch.
export const movementType = pgEnum('movement_type', [
	'receipt',
	'issue',
	'return',
	'transfer',
	'adjustment'
]);
export const stockMovements = pgTable(
	'stock_movements',
	{
		id: serial('id').primaryKey(),
		receiptLineId: integer('receipt_line_id')
			.notNull()
			.references(() => stockReceiptLines.id),
		fromLocationId: integer('from_location_id').references(() => stockLocations.id),
		toLocationId: integer('to_location_id').references(() => stockLocations.id),
		serviceEventId: integer('service_event_id').references(() => serviceEvents.id),
		recordedBy: integer('recorded_by')
			.notNull()
			.references(() => users.userId),
		movementType: movementType('movement_type').notNull(),
		quantity: quantity('quantity').notNull(),
		occurredAt: instant('occurred_at').notNull().defaultNow(),
		note: text('note')
	},
	(t) => [
		index('stock_movements_batch_idx').on(t.receiptLineId),
		index('stock_movements_service_idx').on(t.serviceEventId),
		check('stock_movements_positive', sql`${t.quantity} > 0`),
		check(
			'stock_movements_route',
			sql`case ${t.movementType}
		when 'transfer' then ${t.fromLocationId} is not null and ${t.toLocationId} is not null and ${t.fromLocationId} <> ${t.toLocationId}
		when 'issue' then ${t.fromLocationId} is not null and ${t.toLocationId} is null and ${t.serviceEventId} is not null
		when 'adjustment' then num_nonnulls(${t.fromLocationId}, ${t.toLocationId}) = 1 and ${t.note} is not null
		else ${t.fromLocationId} is null and ${t.toLocationId} is not null end`
		)
	]
);

export const assetParts = pgTable('asset_parts', {
	id: serial('id').primaryKey(),
	installedByMovementId: integer('installed_by_movement_id')
		.notNull()
		.references(() => stockMovements.id),
	serialNumber: text('serial_number'),
	removedByServiceEventId: integer('removed_by_service_event_id').references(() => serviceEvents.id)
});
