import { requireUser, requireRole } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { created, fail, ok, validationFail } from '#lib/server/http/response.ts';
import { createBranch, listBranches } from '#lib/server/services/branch.ts';
import { createBranchSchema } from '#lib/server/validation/branch.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async (event) => {
	requireUser(event);
	const onlyActive = event.url.searchParams.get('active') === 'true';
	const data = await listBranches(onlyActive);
	return ok(data, 'Branches retrieved successfully');
};

export const POST: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createBranchSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const branchCreated = await createBranch(parsed.data);
		return created(branchCreated, 'Branch created successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23505') {
			return fail('Branch code already exists', 409);
		}
		throw err;
	}
};
