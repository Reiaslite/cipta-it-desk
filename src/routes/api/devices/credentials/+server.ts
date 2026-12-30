import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { created, fail, ok, validationFail } from '#lib/server/http/response.ts';
import { issueDeviceCredential, listDeviceCredentials } from '#lib/server/services/device.ts';
import { issueCredentialSchema } from '#lib/server/validation/device.ts';

const listCredentialsQuerySchema = z.object({
	assetId: z.coerce.number().int().positive().optional()
});

export const GET: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listCredentialsQuerySchema.safeParse(rawQuery);
	if (!parsedQuery.success) {
		return validationFail(parsedQuery.error, 'Invalid query parameters');
	}

	const data = await listDeviceCredentials(parsedQuery.data.assetId);
	return ok(data, 'Device credentials retrieved successfully');
};

export const POST: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = issueCredentialSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const credential = await issueDeviceCredential(parsed.data.assetId);
		return created(credential, 'Device credential issued successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid assetId: asset does not exist', 400);
		}
		throw err;
	}
};
