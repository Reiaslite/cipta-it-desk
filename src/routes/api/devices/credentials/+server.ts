import { requireRole } from '#lib/server/auth/guards.ts';
import { getPgErrorCode } from '#lib/server/db/errors.ts';
import { created, fail, ok, validationFail } from '#lib/server/http/response.ts';
import { issueDeviceCredential, listDeviceCredentials } from '#lib/server/services/device.ts';
import { issueCredentialSchema } from '#lib/server/validation/device.ts';
import type { RequestHandler } from '@sveltejs/kit';
import z from 'zod';

const assetIdQuerySchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator']);

	const assetIdParam = event.url.searchParams.get('assetId');
	let assetId: number | undefined;
	if (assetIdParam !== null) {
		const parsed = assetIdQuerySchema.safeParse(assetIdParam);
		if (!parsed.success) {
			return fail('Invalid assetId query parameter', 400);
		}
		assetId = parsed.data;
	}

	const data = await listDeviceCredentials(assetId);
	return ok(data, 'Device credentials fetched successfully');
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
			return fail('Invalid assetId: asset does not exist', 404);
		}
		throw err;
	}
};
