import { requireRole } from '#lib/server/auth/guards.ts';
import { toggleBranchActive } from '#lib/server/services/branch.ts';
import type { RequestHandler } from '@sveltejs/kit';
import z from 'zod';

const idParamSchema = z.coerce.number().int().positive();

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return Response.json({ error: 'Invalid branch ID' }, { status: 400 });
	}

	const updated = await toggleBranchActive(idResult.data);
	if (!updated) {
		return Response.json({ error: 'Branch not found' }, { status: 404 });
	}

	return Response.json({ data: updated });
};
