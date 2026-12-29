import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole, requireUser } from '../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../lib/server/db/errors';
import { created, fail, ok, validationFail } from '../../../../lib/server/http/response';
import { createStockLocation, listStockLocations } from '../../../../lib/server/services/inventory';
import { createStockLocationSchema } from '../../../../lib/server/validation/inventory';

const branchIdQuerySchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const branchIdParam = event.url.searchParams.get('branchId');
	let branchId: number | undefined;
	if (branchIdParam !== null) {
		const parsed = branchIdQuerySchema.safeParse(branchIdParam);
		if (!parsed.success) {
			return fail('Invalid branchId query parameter', 400);
		}
		branchId = parsed.data;
	}

	const data = await listStockLocations(branchId);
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
