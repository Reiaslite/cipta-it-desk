import { and, asc, count, desc, eq, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../db';
import {
	assetParts,
	products,
	stockLevels,
	stockLocations,
	stockMovements,
	stockReceiptLines,
	stockReceipts,
	vendors
} from '../db/schema';
import type {
	CreateProductInput,
	CreateStockLocationInput,
	CreateStockMovementInput,
	CreateStockReceiptInput,
	CreateVendorInput,
	MovementType,
	UpdateProductInput,
	UpdateStockLocationInput,
	UpsertStockLevelInput
} from '../validation/inventory';

function toQuantityStr(val: number): string {
	return val.toFixed(3);
}

function toMoneyStr(val: number): string {
	return val.toFixed(2);
}

export function computeStockBalance(incoming: number, outgoing: number): number {
	return Number((incoming - outgoing).toFixed(3));
}

// Products
export async function listProducts(onlyActive = false) {
	if (onlyActive) {
		return db.select().from(products).where(eq(products.isActive, true)).orderBy(asc(products.id));
	}
	return db.select().from(products).orderBy(asc(products.id));
}

export async function getProductById(id: number) {
	const [row] = await db.select().from(products).where(eq(products.id, id));
	return row ?? null;
}

export async function createProduct(input: CreateProductInput) {
	const [created] = await db.insert(products).values(input).returning();
	return created;
}

export async function updateProduct(id: number, input: UpdateProductInput) {
	const [updated] = await db.update(products).set(input).where(eq(products.id, id)).returning();
	return updated ?? null;
}

// Vendors
export async function listVendors() {
	return db.select().from(vendors).orderBy(asc(vendors.id));
}

export async function getVendorById(id: number) {
	const [row] = await db.select().from(vendors).where(eq(vendors.id, id));
	return row ?? null;
}

export async function createVendor(input: CreateVendorInput) {
	const [created] = await db.insert(vendors).values(input).returning();
	return created;
}

export async function updateVendor(id: number, input: CreateVendorInput) {
	const [updated] = await db.update(vendors).set(input).where(eq(vendors.id, id)).returning();
	return updated ?? null;
}

// Stock Locations
export async function listStockLocations(branchId?: number) {
	const query = db.select().from(stockLocations);
	if (branchId !== undefined) {
		return query.where(eq(stockLocations.branchId, branchId)).orderBy(asc(stockLocations.id));
	}
	return query.orderBy(asc(stockLocations.id));
}

export async function getStockLocationById(id: number) {
	const [row] = await db.select().from(stockLocations).where(eq(stockLocations.id, id));
	return row ?? null;
}

export async function createStockLocation(input: CreateStockLocationInput) {
	const [created] = await db.insert(stockLocations).values(input).returning();
	return created;
}

export async function updateStockLocation(id: number, input: UpdateStockLocationInput) {
	const [updated] = await db
		.update(stockLocations)
		.set(input)
		.where(eq(stockLocations.id, id))
		.returning();
	return updated ?? null;
}

// Stock Levels
export async function listStockLevels(filters?: { locationId?: number; productId?: number }) {
	const conditions: SQL[] = [];
	if (filters?.locationId !== undefined) {
		conditions.push(eq(stockLevels.locationId, filters.locationId));
	}
	if (filters?.productId !== undefined) {
		conditions.push(eq(stockLevels.productId, filters.productId));
	}

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
	return db
		.select()
		.from(stockLevels)
		.where(whereClause)
		.orderBy(asc(stockLevels.locationId), asc(stockLevels.productId));
}

export async function upsertStockLevel(input: UpsertStockLevelInput) {
	const reorderAt = toQuantityStr(input.reorderAt);
	const [row] = await db
		.insert(stockLevels)
		.values({
			locationId: input.locationId,
			productId: input.productId,
			reorderAt
		})
		.onConflictDoUpdate({
			target: [stockLevels.locationId, stockLevels.productId],
			set: { reorderAt }
		})
		.returning();

	return row;
}

// Stock Receipts
export async function listStockReceipts(filters?: { page?: number; limit?: number }) {
	const page = Math.max(1, filters?.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
	const offset = (page - 1) * limit;

	const [items, totalResult] = await Promise.all([
		db
			.select()
			.from(stockReceipts)
			.orderBy(desc(stockReceipts.receivedOn), desc(stockReceipts.id))
			.limit(limit)
			.offset(offset),
		db.select({ total: count() }).from(stockReceipts)
	]);

	return { items, total: totalResult[0]?.total ?? 0, page, limit };
}

export async function getStockReceiptById(receiptId: number) {
	const [receipt] = await db.select().from(stockReceipts).where(eq(stockReceipts.id, receiptId));

	if (!receipt) return null;

	const lines = await db
		.select()
		.from(stockReceiptLines)
		.where(eq(stockReceiptLines.receiptId, receiptId))
		.orderBy(asc(stockReceiptLines.id));

	return { ...receipt, lines };
}

export async function createStockReceipt(recordedBy: number, input: CreateStockReceiptInput) {
	return db.transaction(async (tx) => {
		const [receipt] = await tx
			.insert(stockReceipts)
			.values({
				vendorId: input.vendorId ?? null,
				invoiceRef: input.invoiceRef ?? null,
				receivedOn: input.receivedOn,
				currencyCode: input.currencyCode
			})
			.returning();

		const lineRows = await tx
			.insert(stockReceiptLines)
			.values(
				input.lines.map((line) => ({
					receiptId: receipt.id,
					productId: line.productId,
					quantity: toQuantityStr(line.quantity),
					unitCost:
						line.unitCost !== undefined && line.unitCost !== null
							? toMoneyStr(line.unitCost)
							: null,
					warrantyMonths: line.warrantyMonths ?? null
				}))
			)
			.returning();

		const movementRows = await tx
			.insert(stockMovements)
			.values(
				lineRows.map((line) => ({
					receiptLineId: line.id,
					fromLocationId: null,
					toLocationId: input.toLocationId,
					serviceEventId: null,
					recordedBy,
					movementType: 'receipt' as const,
					quantity: line.quantity,
					note: input.invoiceRef ? `Receipt ${input.invoiceRef}` : null
				}))
			)
			.returning();

		return {
			receipt,
			lines: lineRows,
			movements: movementRows
		};
	});
}

// Stock Movements & Balance
export async function listStockMovements(filters?: {
	locationId?: number;
	productId?: number;
	receiptLineId?: number;
	serviceEventId?: number;
	movementType?: MovementType;
	page?: number;
	limit?: number;
}) {
	const page = Math.max(1, filters?.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
	const offset = (page - 1) * limit;

	const conditions: SQL[] = [];
	if (filters?.locationId !== undefined) {
		const locCond = or(
			eq(stockMovements.fromLocationId, filters.locationId),
			eq(stockMovements.toLocationId, filters.locationId)
		);
		if (locCond) conditions.push(locCond);
	}
	if (filters?.productId !== undefined) {
		conditions.push(eq(stockReceiptLines.productId, filters.productId));
	}
	if (filters?.receiptLineId !== undefined) {
		conditions.push(eq(stockMovements.receiptLineId, filters.receiptLineId));
	}
	if (filters?.serviceEventId !== undefined) {
		conditions.push(eq(stockMovements.serviceEventId, filters.serviceEventId));
	}
	if (filters?.movementType !== undefined) {
		conditions.push(eq(stockMovements.movementType, filters.movementType));
	}

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const [items, totalResult] = await Promise.all([
		db
			.select({
				id: stockMovements.id,
				receiptLineId: stockMovements.receiptLineId,
				productId: stockReceiptLines.productId,
				fromLocationId: stockMovements.fromLocationId,
				toLocationId: stockMovements.toLocationId,
				serviceEventId: stockMovements.serviceEventId,
				recordedBy: stockMovements.recordedBy,
				movementType: stockMovements.movementType,
				quantity: stockMovements.quantity,
				occurredAt: stockMovements.occurredAt,
				note: stockMovements.note
			})
			.from(stockMovements)
			.innerJoin(stockReceiptLines, eq(stockMovements.receiptLineId, stockReceiptLines.id))
			.where(whereClause)
			.orderBy(desc(stockMovements.occurredAt), desc(stockMovements.id))
			.limit(limit)
			.offset(offset),
		db
			.select({ total: count() })
			.from(stockMovements)
			.innerJoin(stockReceiptLines, eq(stockMovements.receiptLineId, stockReceiptLines.id))
			.where(whereClause)
	]);

	return { items, total: totalResult[0]?.total ?? 0, page, limit };
}

export async function recordStockMovement(recordedBy: number, input: CreateStockMovementInput) {
	return db.transaction(async (tx) => {
		const fromLocationId = input.fromLocationId ?? null;
		const toLocationId = input.toLocationId ?? null;
		const serviceEventId = input.serviceEventId ?? null;

		if (fromLocationId !== null) {
			const [balanceRow] = await tx
				.select({
					incoming: sql<string>`coalesce(sum(case when ${stockMovements.toLocationId} = ${fromLocationId} then ${stockMovements.quantity} else 0 end), 0)`,
					outgoing: sql<string>`coalesce(sum(case when ${stockMovements.fromLocationId} = ${fromLocationId} then ${stockMovements.quantity} else 0 end), 0)`
				})
				.from(stockMovements)
				.where(eq(stockMovements.receiptLineId, input.receiptLineId));

			const available = computeStockBalance(
				Number(balanceRow?.incoming ?? 0),
				Number(balanceRow?.outgoing ?? 0)
			);

			if (available < input.quantity) {
				return {
					error: 'INSUFFICIENT_STOCK' as const,
					available,
					data: null
				};
			}
		}

		const [movement] = await tx
			.insert(stockMovements)
			.values({
				receiptLineId: input.receiptLineId,
				fromLocationId,
				toLocationId,
				serviceEventId,
				recordedBy,
				movementType: input.movementType,
				quantity: toQuantityStr(input.quantity),
				note: input.note ?? null
			})
			.returning();

		let assetPart = null;
		if (
			input.movementType === 'issue' &&
			(input.installPart || (input.serialNumber !== undefined && input.serialNumber !== null))
		) {
			const [part] = await tx
				.insert(assetParts)
				.values({
					installedByMovementId: movement.id,
					serialNumber: input.serialNumber ?? null
				})
				.returning();
			assetPart = part;
		}

		return {
			error: null,
			available: null,
			data: { movement, assetPart }
		};
	});
}

export async function listStockBalances(filters?: {
	branchId?: number;
	locationId?: number;
	productId?: number;
	lowStockOnly?: boolean;
	page?: number;
	limit?: number;
}) {
	const page = Math.max(1, filters?.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
	const offset = (page - 1) * limit;

	const conditions: SQL[] = [];
	if (filters?.branchId !== undefined) {
		conditions.push(eq(stockLocations.branchId, filters.branchId));
	}
	if (filters?.locationId !== undefined) {
		conditions.push(eq(stockLocations.id, filters.locationId));
	}
	if (filters?.productId !== undefined) {
		conditions.push(eq(products.id, filters.productId));
	}

	const balanceExpr = sql<string>`(
		coalesce(sum(case when ${stockMovements.toLocationId} = ${stockLocations.id} then ${stockMovements.quantity} else 0 end), 0) -
		coalesce(sum(case when ${stockMovements.fromLocationId} = ${stockLocations.id} then ${stockMovements.quantity} else 0 end), 0)
	)`;

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
	const havingClause = filters?.lowStockOnly
		? sql`${stockLevels.reorderAt} is not null and ${balanceExpr} <= ${stockLevels.reorderAt}`
		: undefined;

	const baseRows = await db
		.select({
			locationId: stockLocations.id,
			locationName: stockLocations.name,
			branchId: stockLocations.branchId,
			productId: products.id,
			sku: products.sku,
			productName: products.name,
			baseUnit: products.baseUnit,
			balance: balanceExpr,
			reorderAt: stockLevels.reorderAt
		})
		.from(stockMovements)
		.innerJoin(stockReceiptLines, eq(stockMovements.receiptLineId, stockReceiptLines.id))
		.innerJoin(products, eq(stockReceiptLines.productId, products.id))
		.innerJoin(
			stockLocations,
			or(
				eq(stockMovements.toLocationId, stockLocations.id),
				eq(stockMovements.fromLocationId, stockLocations.id)
			)
		)
		.leftJoin(
			stockLevels,
			and(eq(stockLevels.locationId, stockLocations.id), eq(stockLevels.productId, products.id))
		)
		.where(whereClause)
		.groupBy(
			stockLocations.id,
			stockLocations.name,
			stockLocations.branchId,
			products.id,
			products.sku,
			products.name,
			products.baseUnit,
			stockLevels.reorderAt
		)
		.having(havingClause)
		.orderBy(asc(stockLocations.id), asc(products.id));

	const total = baseRows.length;
	const items = baseRows.slice(offset, offset + limit).map((row) => {
		const balance = Number(row.balance);
		const reorderAt = row.reorderAt !== null ? Number(row.reorderAt) : null;
		return {
			...row,
			balance,
			reorderAt,
			lowStock: reorderAt !== null ? balance <= reorderAt : false
		};
	});

	return { items, total, page, limit };
}

// Asset Parts
export async function listAssetParts(onlyInstalled = false) {
	const base = db
		.select({
			id: assetParts.id,
			installedByMovementId: assetParts.installedByMovementId,
			serialNumber: assetParts.serialNumber,
			removedByServiceEventId: assetParts.removedByServiceEventId,
			receiptLineId: stockMovements.receiptLineId,
			productId: stockReceiptLines.productId,
			serviceEventId: stockMovements.serviceEventId
		})
		.from(assetParts)
		.innerJoin(stockMovements, eq(assetParts.installedByMovementId, stockMovements.id))
		.innerJoin(stockReceiptLines, eq(stockMovements.receiptLineId, stockReceiptLines.id));

	if (onlyInstalled) {
		return base
			.where(sql`${assetParts.removedByServiceEventId} is null`)
			.orderBy(desc(assetParts.id));
	}
	return base.orderBy(desc(assetParts.id));
}

export async function removeAssetPart(id: number, removedByServiceEventId: number) {
	const [updated] = await db
		.update(assetParts)
		.set({ removedByServiceEventId })
		.where(and(eq(assetParts.id, id), sql`${assetParts.removedByServiceEventId} is null`))
		.returning();

	return updated ?? null;
}
