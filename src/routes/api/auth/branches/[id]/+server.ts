import { requireRole, requireUser } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { getBranchById, updateBranch } from '#lib/server/services/branch.ts';
import { updateBranchSchema } from '#lib/server/validation/branch.ts';
import type { RequestHandler } from '@sveltejs/kit';
import z from 'zod';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return Response.json({ error: 'Invalid branch ID' }, { status: 400 });
	}

	const data = await getBranchById(idResult.data);
	if (!data) {
		return Response.json({ error: 'Branch not found' }, { status: 404 });
	}

	return Response.json({ data });
};

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return Response.json({ error: 'Invalid branch ID' }, { status: 400 });
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = updateBranchSchema.safeParse(raw);
	if (!parsed.success) {
		return Response.json(
			{
				error: 'Validation failed',
				details: z.flattenError(parsed.error).fieldErrors
			},
			{ status: 400 }
		);
	}

	try {
		const updated = await updateBranch(idResult.data, parsed.data);
		if (!updated) {
			return Response.json({ error: 'Branch not found' }, { status: 404 });
		}
		return Response.json({ data: updated });
	} catch (err) {
		if (getPgErrorCode(err) === '23505') {
			return Response.json({ error: 'Branch code already exists' }, { status: 409 });
		}
		throw err;
	}
};
