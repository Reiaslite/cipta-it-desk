import { asc, eq } from 'drizzle-orm';
import { branch } from '../db/schema';
import { db } from '../db';
import type { createBranchSchema, updateBranchSchema } from '../validation/branch';

export async function listBranches(onlyActive = false) {
	if (onlyActive) {
		return db.select().from(branch).where(eq(branch.isActive, true)).orderBy(asc(branch.branchId));
	}
	return db.select().from(branch).orderBy(asc(branch.branchId));
}

export async function getBranchById(branchId: number) {
	const [row] = await db.select().from(branch).where(eq(branch.branchId, branchId));
	return row ?? null;
}

export async function createBranch(input: createBranchSchema) {
	const [created] = await db
		.insert(branch)
		.values({
			code: input.code,
			name: input.name,
			isActive: input.isActive
		})
		.returning();
	return created;
}

export async function updateBranch(branchId: number, input: updateBranchSchema) {
	const [updated] = await db
		.update(branch)
		.set(input)
		.where(eq(branch.branchId, branchId))
		.returning();
	return updated ?? null;
}

export async function toggleBranchActive(branchId: number) {
	const existing = await getBranchById(branchId);
	if (!existing) return null;

	const [updated] = await db
		.update(branch)
		.set({ isActive: !existing.isActive })
		.where(eq(branch.branchId, branchId))
		.returning();
	return updated ?? null;
}
