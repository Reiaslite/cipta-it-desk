import type { RequestHandler } from '@sveltejs/kit';
import { requireRole, requireUser } from '../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../lib/server/db/errors';
import { created, fail, paginated, validationFail } from '../../../../lib/server/http/response';
import { createStockReceipt, listStockReceipts } from '../../../../lib/server/services/inventory';
import {
	createStockReceiptSchema,
	paginationQuerySchema
} from '../../../../lib/server/validation/inventory';

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = paginationQuerySchema.safeParse(rawQuery);
	if (!parsedQuery.success) {
		return validationFail(parsedQuery.error, 'Invalid query parameters');
	}

	const result = await listStockReceipts(parsedQuery.data);
	return paginated(
		result.items,
		{
			page: result.page,
			limit: result.limit,
			total: result.total,
			sortField: 'receivedOn',
			sortDirection: 'DESC'
		},
		'Stock receipts retrieved successfully'
	);
};

export const POST: RequestHandler = async (event) => {
	const currentUser = requireRole(event, ['super_admin', 'admin', 'operator', 'accounting']);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createStockReceiptSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const receipt = await createStockReceipt(currentUser.userId, parsed.data);
		return created(receipt, 'Stock receipt recorded successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid vendorId, productId, or toLocationId reference', 400);
		}
		throw err;
	}
};
