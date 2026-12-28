import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '../../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../../lib/server/db/errors';
import { fail, ok, validationFail } from '../../../../../lib/server/http/response';
import { assignAsset } from '../../../../../lib/server/services/asset';
import { assignAssetSchema } from '../../../../../lib/server/validation/asset';

const idParamSchema = z.coerce.number().int().positive();

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid asset ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = assignAssetSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const updated = await assignAsset(idResult.data, parsed.data.assignedTo);
		if (!updated) {
			return fail('Asset not found', 404);
		}
		const message =
			parsed.data.assignedTo === null
				? 'Asset unassigned successfully'
				: 'Asset assigned successfully';
		return ok(updated, message);
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid assignedTo: user does not exist', 400);
		}
		throw err;
	}
};
