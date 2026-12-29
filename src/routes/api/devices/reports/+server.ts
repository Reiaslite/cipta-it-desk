import { requireRole } from '#lib/server/auth/guards.ts';
import { created, fail, ok, paginated, validationFail } from '#lib/server/http/response.ts';
import {
	ingestDeviceReport,
	listDeviceReports,
	verifyDeviceToken
} from '#lib/server/services/device.ts';
import {
	createDeviceReportSchema,
	listDeviceReportsQuerySchema
} from '#lib/server/validation/device.ts';
import type { RequestHandler } from '@sveltejs/kit';

function extractBearerToken(authHeader: string | null): string | null {
	if (!authHeader) return null;
	const [scheme, token] = authHeader.split(' ');
	if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
	return token.trim();
}

export const GET: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'operator', 'auditor']);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listDeviceReportsQuerySchema.safeParse(rawQuery);
	if (!parsedQuery.success) {
		return validationFail(parsedQuery.error, 'Invalid query parameters');
	}

	const result = await listDeviceReports(parsedQuery.data);
	return paginated(
		result.items,
		{
			page: result.page,
			limit: result.limit,
			total: result.total,
			sortField: 'collectedAt',
			sortDirection: 'DESC'
		},
		'Device reports retrieved successfully'
	);
};

export const POST: RequestHandler = async ({ request }) => {
	const rawToken = extractBearerToken(request.headers.get('authorization'));
	if (!rawToken) {
		return fail('Missing device bearer token', 401);
	}

	const credential = await verifyDeviceToken(rawToken);
	if (!credential) {
		return fail('Invalid or revoked device token', 401);
	}

	const raw: unknown = await request.json().catch(() => null);
	const parsed = createDeviceReportSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	const result = await ingestDeviceReport(credential.assetId, parsed.data);
	if (result.conflictAsset) {
		return fail('Report ID already belongs to another asset', 409);
	}

	if (result.created) {
		return created(result.report, 'Device report recorded successfully');
	}

	return ok(result.report, 'Device report already recorded');
};
