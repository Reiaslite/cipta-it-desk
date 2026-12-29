import type { RequestHandler } from '@sveltejs/kit';
import { requireRole, requireUser } from '../../../../lib/server/auth/guards';
import { created, ok, validationFail } from '../../../../lib/server/http/response';
import { createVendor, listVendors } from '../../../../lib/server/services/inventory';
import { createVendorSchema } from '../../../../lib/server/validation/inventory';

export const GET: RequestHandler = async (event) => {
	requireUser(event);
	const data = await listVendors();
	return ok(data, 'Vendors retrieved successfully');
};

export const POST: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator', 'accounting']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createVendorSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	const vendor = await createVendor(parsed.data);
	return created(vendor, 'Vendor created successfully');
};
