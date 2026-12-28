import { and, asc, count, eq, type SQL } from 'drizzle-orm';
import { db } from '../db';
import { assets } from '../db/schema';
import type { AssetStatus, CreateAssetInput, UpdateAssetInput } from '../validation/asset';

export interface ListAssetsFilters {
	branchId?: number;
	status?: AssetStatus;
	assignedTo?: number;
	page?: number;
	limit?: number;
}

export async function listAssets(filters?: ListAssetsFilters) {
	const page = Math.max(1, filters?.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
	const offset = (page - 1) * limit;

	const conditions: SQL[] = [];
	if (filters?.branchId !== undefined) {
		conditions.push(eq(assets.branchId, filters.branchId));
	}
	if (filters?.status !== undefined) {
		conditions.push(eq(assets.status, filters.status));
	}
	if (filters?.assignedTo !== undefined) {
		conditions.push(eq(assets.assignedTo, filters.assignedTo));
	}

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const [items, totalResult] = await Promise.all([
		db
			.select()
			.from(assets)
			.where(whereClause)
			.orderBy(asc(assets.assetId))
			.limit(limit)
			.offset(offset),
		db.select({ total: count() }).from(assets).where(whereClause)
	]);

	return {
		items,
		total: totalResult[0]?.total ?? 0,
		page,
		limit
	};
}

export async function getAssetById(assetId: number) {
	const [row] = await db.select().from(assets).where(eq(assets.assetId, assetId));
	return row ?? null;
}

export async function createAsset(input: CreateAssetInput) {
	const [created] = await db
		.insert(assets)
		.values({
			assetTag: input.assetTag,
			branchId: input.branchId,
			assignedTo: input.assignedTo ?? null,
			locationNote: input.locationNote ?? null,
			status: input.status,
			retiredAt: input.status === 'retired' ? new Date() : null
		})
		.returning();
	return created;
}

export async function updateAsset(assetId: number, input: UpdateAssetInput) {
	const retiredAtPatch =
		input.status === 'retired'
			? { retiredAt: new Date() }
			: input.status !== undefined
				? { retiredAt: null }
				: {};

	const [updated] = await db
		.update(assets)
		.set({
			...input,
			...retiredAtPatch
		})
		.where(eq(assets.assetId, assetId))
		.returning();

	return updated ?? null;
}

export async function assignAsset(assetId: number, assignedTo: number | null) {
	const [updated] = await db
		.update(assets)
		.set({ assignedTo })
		.where(eq(assets.assetId, assetId))
		.returning();

	return updated ?? null;
}

export async function retireAsset(assetId: number) {
	const [updated] = await db
		.update(assets)
		.set({
			status: 'retired',
			retiredAt: new Date()
		})
		.where(eq(assets.assetId, assetId))
		.returning();

	return updated ?? null;
}
