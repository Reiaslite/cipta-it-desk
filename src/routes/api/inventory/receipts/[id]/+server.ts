import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '../../../../../lib/server/auth/guards';
import { fail, ok } from '../../../../../lib/server/http/response';
import { getStockReceiptById } from '../../../../../lib/server/services/inventory';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid receipt ID', 400);
	}

	const receipt = await getStockReceiptById(idResult.data);
	if (!receipt) {
		return fail('Stock receipt not found', 404);
	}

	return ok(receipt, 'Stock receipt retrieved successfully');
};
