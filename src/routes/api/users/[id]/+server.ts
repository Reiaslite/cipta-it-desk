import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../lib/server/db/errors';
import { fail, ok, validationFail } from '../../../../lib/server/http/response';
import { getUserById, updateUser } from '../../../../lib/server/services/user';
import { updateUserSchema } from '../../../../lib/server/validation/user';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'manager', 'auditor', 'owner']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid user ID', 400);
	}

	const data = await getUserById(idResult.data);
	if (!data) {
		return fail('User not found', 404);
	}

	return ok(data, 'User retrieved successfully');
};

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid user ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = updateUserSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const updated = await updateUser(idResult.data, parsed.data);
		if (!updated) {
			return fail('User not found', 404);
		}
		return ok(updated, 'User updated successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid branchId: branch does not exist', 400);
		}
		throw err;
	}
};
