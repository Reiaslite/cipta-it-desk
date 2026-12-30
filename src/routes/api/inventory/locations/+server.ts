import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole, requireUser } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { created, fail, ok, validationFail } from '#lib/server/http/response.ts';
import { createStockLocation, listStockLocations } from '#lib/server/services/inventory.ts';
import { createStockLocationSchema } from '#lib/server/validation/inventory.ts';

const listLocationsQuerySchema = z.object({
	branchId: z.coerce.number().int().positive().optional()
});

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listLocationsQuerySchema.safeParse(rawQuery);
	if (!parsedQuery.success) {
		return validationFail(parsedQuery.error, 'Invalid query parameters');
	}

	const data = await listStockLocations(parsedQuery.data.branchId);
	return ok(data, 'Stock locations retrieved successfully');
};

export const POST: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createStockLocationSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const location = await createStockLocation(parsed.data);
		return created(location, 'Stock location created successfully');
	} catch (err) {
		const code = getPgErrorCode(err);
		if (code === '23505') {
			return fail('Stock location already exists in this branch', 409);
		}
		if (code === '23503') {
			return fail('Invalid branchId: branch does not exist', 400);
		}
		throw err;
	}
};
