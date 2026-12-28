import { requireUser, requireRole } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { createBranch, listBranches } from '#lib/server/services/branch.ts';
import { createBranchSchema } from '#lib/server/validation/branch.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async (event) => {
	requireUser(event);
	const onlyActive = event.url.searchParams.get('active') === 'true';
	const data = await listBranches(onlyActive);
	return Response.json({ data });
};

export const POST: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createBranchSchema.safeParse(raw);
	if (!parsed.success) {
		return Response.json(
			{
				error: 'Validation failed',
				details: parsed.error.flatten().fieldErrors
			},
			{ status: 400 }
		);
	}

	try {
		const created = await createBranch(parsed.data);
		return Response.json({ data: created }, { status: 201 });
	} catch (err) {
		if (getPgErrorCode(err) === '23505') {
			return Response.json({ error: 'Branch code already exists' }, { status: 409 });
		}
		throw err;
	}
};
