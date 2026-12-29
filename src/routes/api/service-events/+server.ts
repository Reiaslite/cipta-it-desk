import type { RequestHandler } from '@sveltejs/kit';
import { requireRole, requireUser } from '../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../lib/server/db/errors';
import { created, fail, paginated, validationFail } from '../../../lib/server/http/response';
import { createServiceEvent, listServiceEvents } from '../../../lib/server/services/service-events';
import {
	createServiceEventSchema,
	listServiceEventsQuerySchema
} from '../../../lib/server/validation/service-event';

export const GET: RequestHandler = async (event) => {
	const currentUser = requireUser(event);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listServiceEventsQuerySchema.safeParse(rawQuery);
	if (!parsedQuery.success) {
		return validationFail(parsedQuery.error, 'Invalid query parameters');
	}

	let branchId = parsedQuery.data.branchId;
	if (
		branchId === undefined &&
		currentUser.role !== 'super_admin' &&
		currentUser.role !== 'owner' &&
		currentUser.role !== 'auditor'
	) {
		branchId = currentUser.branchId;
	}

	const result = await listServiceEvents({
		...parsedQuery.data,
		branchId
	});

	return paginated(
		result.items,
		{
			page: result.page,
			limit: result.limit,
			total: result.total,
			sortField: 'performedAt',
			sortDirection: 'DESC'
		},
		'Service events retrieved successfully'
	);
};

export const POST: RequestHandler = async (event) => {
	const currentUser = requireRole(event, ['super_admin', 'admin', 'manager', 'operator']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createServiceEventSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const result = await createServiceEvent(currentUser.userId, parsed.data);
		if (result.error === 'TICKET_NOT_FOUND') {
			return fail('Invalid ticketId: ticket does not exist', 404);
		}
		if (result.error === 'TICKET_ASSET_MISMATCH') {
			return fail('Ticket does not belong to the specified assetId', 400);
		}
		return created(result.data, 'Service event recorded successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid assetId, ticketId, or technicianId reference', 400);
		}
		throw err;
	}
};
