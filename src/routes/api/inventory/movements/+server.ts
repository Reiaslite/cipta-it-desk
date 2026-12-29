import type { RequestHandler } from '@sveltejs/kit';
import { requireRole, requireUser } from '../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../lib/server/db/errors';
import { created, fail, paginated, validationFail } from '../../../../lib/server/http/response';
import { listStockMovements, recordStockMovement } from '../../../../lib/server/services/inventory';
import {
	createStockMovementSchema,
	listStockMovementsQuerySchema
} from '../../../../lib/server/validation/inventory';

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listStockMovementsQuerySchema.safeParse(rawQuery);
	if (!parsedQuery.success) {
		return validationFail(parsedQuery.error, 'Invalid query parameters');
	}

	const result = await listStockMovements(parsedQuery.data);
	return paginated(
		result.items,
		{
			page: result.page,
			limit: result.limit,
			total: result.total,
			sortField: 'occurredAt',
			sortDirection: 'DESC'
		},
		'Stock movements retrieved successfully'
	);
};

export const POST: RequestHandler = async (event) => {
	const currentUser = requireRole(event, ['super_admin', 'admin', 'operator']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createStockMovementSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const result = await recordStockMovement(currentUser.userId, parsed.data);
		if (result.error === 'INSUFFICIENT_STOCK') {
			return fail(
				`Insufficient stock in batch at source location (available: ${String(result.available)})`,
				409
			);
		}
		return created(result.data, 'Stock movement recorded successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid receiptLineId, locationId, or serviceEventId reference', 400);
		}
		throw err;
	}
};
