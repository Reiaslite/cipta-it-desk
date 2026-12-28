import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../lib/server/db/errors';
import { created, fail, ok, validationFail } from '../../../lib/server/http/response';
import { createUser, listUsers } from '../../../lib/server/services/user';
import { createUserSchema } from '../../../lib/server/validation/user';

const branchIdQuerySchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	const currentUser = requireRole(event, ['super_admin', 'admin', 'manager', 'auditor', 'owner']);

	const branchIdParam = event.url.searchParams.get('branchId');
	let branchId: number | undefined;

	if (branchIdParam !== null) {
		const parsedBranchId = branchIdQuerySchema.safeParse(branchIdParam);
		if (!parsedBranchId.success) {
			return fail('Invalid branchId query parameter', 400);
		}
		branchId = parsedBranchId.data;
	} else if (
		currentUser.role !== 'super_admin' &&
		currentUser.role !== 'owner' &&
		currentUser.role !== 'auditor'
	) {
		// Scope branch-level managers/admins to their own branch unless specified/allowed globally.
		branchId = currentUser.branchId;
	}

	const onlyActive = event.url.searchParams.get('active') === 'true';
	const data = await listUsers({ branchId, onlyActive });
	return ok(data, 'Users retrieved successfully');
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
