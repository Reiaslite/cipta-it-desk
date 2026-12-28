import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '../../../../../lib/server/auth/guards';
import { fail, ok } from '../../../../../lib/server/http/response';
import { retireAsset } from '../../../../../lib/server/services/asset';

const idParamSchema = z.coerce.number().int().positive();

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid asset ID', 400);
	}

	const updated = await retireAsset(idResult.data);
	if (!updated) {
		return fail('Asset not found', 404);
	}

	return ok(updated, 'Asset retired successfully');
};
