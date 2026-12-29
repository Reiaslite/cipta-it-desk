import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole, requireUser } from '../../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../../lib/server/db/errors';
import { fail, ok, validationFail } from '../../../../../lib/server/http/response';
import {
	getStockLocationById,
	updateStockLocation
} from '../../../../../lib/server/services/inventory';
import { updateStockLocationSchema } from '../../../../../lib/server/validation/inventory';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid stock location ID', 400);
	}

	const data = await getStockLocationById(idResult.data);
	if (!data) {
		return fail('Stock location not found', 404);
	}

	return ok(data, 'Stock location retrieved successfully');
};

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid stock location ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = updateStockLocationSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const updated = await updateStockLocation(idResult.data, parsed.data);
		if (!updated) {
			return fail('Stock location not found', 404);
		}
		return ok(updated, 'Stock location updated successfully');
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
