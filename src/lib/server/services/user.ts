import { and, asc, count, eq, type SQL } from 'drizzle-orm';
import { hashPassword } from '../auth/password';
import { db } from '../db';
import { sessions, users } from '../db/schema';
import type { CreateUserInput, UpdateUserInput } from '../validation/user';

const userPublicColumns = {
	userId: users.userId,
	branchId: users.branchId,
	username: users.username,
	fullName: users.fullName,
	role: users.role,
	isActive: users.isActive,
	createdAt: users.createdAt,
	updatedAt: users.updatedAt
};

export async function listUsers(filters?: {
	branchId?: number;
	onlyActive?: boolean;
	page?: number;
	limit?: number;
}) {
	const page = Math.max(1, filters?.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
	const offset = (page - 1) * limit;

	const conditions: SQL[] = [];
	if (filters?.branchId !== undefined) {
		conditions.push(eq(users.branchId, filters.branchId));
	}
	if (filters?.onlyActive) {
		conditions.push(eq(users.isActive, true));
	}

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const [items, totalResult] = await Promise.all([
		db
			.select(userPublicColumns)
			.from(users)
			.where(whereClause)
			.orderBy(asc(users.userId))
			.limit(limit)
			.offset(offset),
		db.select({ total: count() }).from(users).where(whereClause)
	]);

	return {
		items,
		total: totalResult[0]?.total ?? 0,
		page,
		limit
	};
}

export async function getUserById(userId: number) {
	const [row] = await db.select(userPublicColumns).from(users).where(eq(users.userId, userId));
	return row ?? null;
}

export async function createUser(input: CreateUserInput) {
	const [created] = await db
		.insert(users)
		.values({
			branchId: input.branchId,
			username: input.username,
			passwordHash: hashPassword(input.password),
			fullName: input.fullName,
			role: input.role,
			isActive: input.isActive
		})
		.returning(userPublicColumns);

	return created;
}

export async function updateUser(userId: number, input: UpdateUserInput) {
	const [updated] = await db
		.update(users)
		.set(input)
		.where(eq(users.userId, userId))
		.returning(userPublicColumns);

	if (!updated) return null;

	// Revoke active sessions immediately when a user is deactivated.
	if (input.isActive === false) {
		await db.update(sessions).set({ revoked: true }).where(eq(sessions.userId, userId));
	}

	return updated;
}

export async function resetUserPassword(userId: number, newPassword: string) {
	const [updated] = await db
		.update(users)
		.set({ passwordHash: hashPassword(newPassword) })
		.where(eq(users.userId, userId))
		.returning(userPublicColumns);

	if (!updated) return null;

	await db.update(sessions).set({ revoked: true }).where(eq(sessions.userId, userId));

	return updated;
}
