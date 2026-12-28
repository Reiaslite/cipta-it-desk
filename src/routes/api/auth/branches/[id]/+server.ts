import { requireRole, requireUser } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { fail, ok, validationFail } from '#lib/server/http/response.ts';
import { getBranchById, updateBranch } from '#lib/server/services/branch.ts';
import { updateBranchSchema } from '#lib/server/validation/branch.ts';
import type { RequestHandler } from '@sveltejs/kit';
import z from 'zod';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid branch ID', 400);
	}

	const data = await getBranchById(idResult.data);
	if (!data) {
		return fail('Branch not found', 404);
	}

	return ok(data, 'Branch retrieved successfully');
};

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid branch ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = updateBranchSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const updated = await updateBranch(idResult.data, parsed.data);
		if (!updated) {
			return fail('Branch not found', 404);
		}
		return ok(updated, 'Branch updated successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23505') {
			return fail('Branch code already exists', 409);
		}
		throw err;
	}
};
