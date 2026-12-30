import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { created, fail, paginated, validationFail } from '#lib/server/http/response.ts';
import { createUser, listUsers } from '#lib/server/services/user.ts';
import { createUserSchema } from '#lib/server/validation/user.ts';

const listUsersQuerySchema = z.object({
	branchId: z.coerce.number().int().positive().optional(),
	active: z
		.enum(['true', 'false'])
		.optional()
		.transform((v) => v === 'true'),
	page: z.coerce.number().int().positive().optional().default(1),
	limit: z.coerce.number().int().positive().max(100).optional().default(20)
});

export const GET: RequestHandler = async (event) => {
	const currentUser = requireRole(event, ['super_admin', 'admin', 'manager', 'auditor', 'owner']);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listUsersQuerySchema.safeParse(rawQuery);
	if (!parsedQuery.success) {
		return validationFail(parsedQuery.error, 'Invalid query parameters');
	}

	let branchId = parsedQuery.data.branchId;
	if (
		branchId === undefined &&
		currentUser.role !== 'super_admin' &&
		currentUser.role !== 'owner' &&
		currentUser.role !== 'auditor'
	) {
		// Scope branch-level managers/admins to their own branch unless specified/allowed globally.
		branchId = currentUser.branchId;
	}

	const result = await listUsers({
		branchId,
		onlyActive: parsedQuery.data.active,
		page: parsedQuery.data.page,
		limit: parsedQuery.data.limit
	});

	return paginated(
		result.items,
		{
			page: result.page,
			limit: result.limit,
			total: result.total,
			sortField: 'userId',
			sortDirection: 'ASC'
		},
		'Users retrieved successfully'
	);
};

export const POST: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createUserSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const userCreated = await createUser(parsed.data);
		return created(userCreated, 'User created successfully');
	} catch (err) {
		const code = getPgErrorCode(err);
		if (code === '23505') {
			return fail('Username already exists', 409);
		}
		if (code === '23503') {
			return fail('Invalid branchId: branch does not exist', 400);
		}
		throw err;
	}
};
