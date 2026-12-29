import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole, requireUser } from '../../../../../lib/server/auth/guards';
import { fail, ok, validationFail } from '../../../../../lib/server/http/response';
import { getVendorById, updateVendor } from '../../../../../lib/server/services/inventory';
import { updateVendorSchema } from '../../../../../lib/server/validation/inventory';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid vendor ID', 400);
	}

	const data = await getVendorById(idResult.data);
	if (!data) {
		return fail('Vendor not found', 404);
	}

	return ok(data, 'Vendor retrieved successfully');
};

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator', 'accounting']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid vendor ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = updateVendorSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	const updated = await updateVendor(idResult.data, parsed.data);
	if (!updated) {
		return fail('Vendor not found', 404);
	}

	return ok(updated, 'Vendor updated successfully');
};
