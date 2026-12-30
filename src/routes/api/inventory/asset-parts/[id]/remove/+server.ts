import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { fail, ok, validationFail } from '#lib/server/http/response.ts';
import { removeAssetPart } from '#lib/server/services/inventory.ts';
import { removeAssetPartSchema } from '#lib/server/validation/inventory.ts';

const idParamSchema = z.coerce.number().int().positive();

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid asset part ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = removeAssetPartSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const updated = await removeAssetPart(idResult.data, parsed.data.removedByServiceEventId);
		if (!updated) {
			return fail('Installed asset part not found', 404);
		}
		return ok(updated, 'Asset part marked as removed');
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid removedByServiceEventId: service event does not exist', 400);
		}
		throw err;
	}
};
