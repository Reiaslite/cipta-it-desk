import { requireRole } from '#lib/server/auth/guards.ts';
import { fail, ok } from '#lib/server/http/response.ts';
import { toggleBranchActive } from '#lib/server/services/branch.ts';
import type { RequestHandler } from '@sveltejs/kit';
import z from 'zod';

const idParamSchema = z.coerce.number().int().positive();

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid branch ID', 400);
	}

	const updated = await toggleBranchActive(idResult.data);
	if (!updated) {
		return fail('Branch not found', 404);
	}

	return ok(updated, 'Branch status toggled successfully');
};
