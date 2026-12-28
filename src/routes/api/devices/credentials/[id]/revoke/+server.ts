import { requireRole } from '#lib/server/auth/guards.ts';
import { fail, ok } from '#lib/server/http/response.ts';
import { revokeDeviceCredential } from '#lib/server/services/device.ts';
import type { RequestHandler } from '@sveltejs/kit';
import z from 'zod';

const idParamSchema = z.coerce.number().int().positive();

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid credential ID', 400);
	}

	const revoked = await revokeDeviceCredential(idResult.data);
	if (!revoked) {
		return fail('Active credential not found', 404);
	}

	return ok(revoked, 'Device credential revoked successfully');
};
