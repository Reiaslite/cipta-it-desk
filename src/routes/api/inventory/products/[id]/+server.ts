import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole, requireUser } from '../../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../../lib/server/db/errors';
import { fail, ok, validationFail } from '../../../../../lib/server/http/response';
import { getProductById, updateProduct } from '../../../../../lib/server/services/inventory';
import { updateProductSchema } from '../../../../../lib/server/validation/inventory';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid product ID', 400);
	}

	const data = await getProductById(idResult.data);
	if (!data) {
		return fail('Product not found', 404);
	}

	return ok(data, 'Product retrieved successfully');
};

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid product ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = updateProductSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const updated = await updateProduct(idResult.data, parsed.data);
		if (!updated) {
			return fail('Product not found', 404);
		}
		return ok(updated, 'Product updated successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23505') {
			return fail('Product SKU already exists', 409);
		}
		throw err;
	}
};
