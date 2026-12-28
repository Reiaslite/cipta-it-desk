import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole, requireUser } from '../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../lib/server/db/errors';
import { fail, ok, validationFail } from '../../../../lib/server/http/response';
import { getAssetById, updateAsset } from '../../../../lib/server/services/asset';
import { updateAssetSchema } from '../../../../lib/server/validation/asset';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid asset ID', 400);
	}

	const data = await getAssetById(idResult.data);
	if (!data) {
		return fail('Asset not found', 404);
	}

	return ok(data, 'Asset retrieved successfully');
};

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid asset ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = updateAssetSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const updated = await updateAsset(idResult.data, parsed.data);
		if (!updated) {
			return fail('Asset not found', 404);
		}
		return ok(updated, 'Asset updated successfully');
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
