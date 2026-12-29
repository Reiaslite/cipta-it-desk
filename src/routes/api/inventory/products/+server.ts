import type { RequestHandler } from '@sveltejs/kit';
import { requireRole, requireUser } from '../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../lib/server/db/errors';
import { created, fail, ok, validationFail } from '../../../../lib/server/http/response';
import { createProduct, listProducts } from '../../../../lib/server/services/inventory';
import { createProductSchema } from '../../../../lib/server/validation/inventory';

export const GET: RequestHandler = async (event) => {
	requireUser(event);
	const onlyActive = event.url.searchParams.get('active') === 'true';
	const data = await listProducts(onlyActive);
	return ok(data, 'Products retrieved successfully');
};

export const POST: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createProductSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const product = await createProduct(parsed.data);
		return created(product, 'Product created successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23505') {
			return fail('Product SKU already exists', 409);
		}
		throw err;
	}
};
