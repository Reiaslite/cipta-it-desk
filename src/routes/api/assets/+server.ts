import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole, requireUser } from '../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../lib/server/db/errors';
import { created, fail, paginated, validationFail } from '../../../lib/server/http/response';
import { createAsset, listAssets } from '../../../lib/server/services/asset';
import { assetStatusSchema, createAssetSchema } from '../../../lib/server/validation/asset';

const listAssetsQuerySchema = z.object({
	branchId: z.coerce.number().int().positive().optional(),
	status: assetStatusSchema.optional(),
	assignedTo: z.coerce.number().int().positive().optional(),
	page: z.coerce.number().int().positive().optional().default(1),
	limit: z.coerce.number().int().positive().max(100).optional().default(20)
});

export const GET: RequestHandler = async (event) => {
	const currentUser = requireUser(event);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listAssetsQuerySchema.safeParse(rawQuery);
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
		branchId = currentUser.branchId;
	}

	const result = await listAssets({
		branchId,
		status: parsedQuery.data.status,
		assignedTo: parsedQuery.data.assignedTo,
		page: parsedQuery.data.page,
		limit: parsedQuery.data.limit
	});

	return paginated(
		result.items,
		{
			page: result.page,
			limit: result.limit,
			total: result.total,
			sortField: 'assetId',
			sortDirection: 'ASC'
		},
		'Assets retrieved successfully'
	);
};

export const POST: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createAssetSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const assetCreated = await createAsset(parsed.data);
		return created(assetCreated, 'Asset created successfully');
	} catch (err) {
		const code = getPgErrorCode(err);
		if (code === '23505') {
			return fail('Asset tag already exists', 409);
		}
		if (code === '23503') {
			return fail('Invalid branchId or assignedTo reference', 400);
		}
		throw err;
	}
};
