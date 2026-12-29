import type { RequestHandler } from '@sveltejs/kit';
import { requireUser } from '../../../../lib/server/auth/guards';
import { ok } from '../../../../lib/server/http/response';
import { listAssetParts } from '../../../../lib/server/services/inventory';

export const GET: RequestHandler = async (event) => {
	requireUser(event);
	const onlyInstalled = event.url.searchParams.get('installed') === 'true';
	const data = await listAssetParts(onlyInstalled);
	return ok(data, 'Asset parts retrieved successfully');
};
