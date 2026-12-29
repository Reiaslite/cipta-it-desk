import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole, requireUser } from '../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../lib/server/db/errors';
import { fail, ok, validationFail } from '../../../../lib/server/http/response';
import { listStockLevels, upsertStockLevel } from '../../../../lib/server/services/inventory';
import { upsertStockLevelSchema } from '../../../../lib/server/validation/inventory';

const stockLevelQuerySchema = z.object({
	locationId: z.coerce.number().int().positive().optional(),
	productId: z.coerce.number().int().positive().optional()
});

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = stockLevelQuerySchema.safeParse(rawQuery);
	if (!parsedQuery.success) {
		return validationFail(parsedQuery.error, 'Invalid query parameters');
	}

	const data = await listStockLevels(parsedQuery.data);
	return ok(data, 'Stock levels retrieved successfully');
};

export const PUT: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = upsertStockLevelSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const level = await upsertStockLevel(parsed.data);
		return ok(level, 'Stock level saved successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid locationId or productId reference', 400);
		}
		throw err;
	}
};
