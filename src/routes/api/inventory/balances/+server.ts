import type { RequestHandler } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guards.ts';
import { paginated, validationFail } from '#lib/server/http/response.ts';
import { listStockBalances } from '#lib/server/services/inventory.ts';
import { listStockBalancesQuerySchema } from '#lib/server/validation/inventory.ts';

export const GET: RequestHandler = async (event) => {
	const currentUser = requireUser(event);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listStockBalancesQuerySchema.safeParse(rawQuery);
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

	const result = await listStockBalances({
		...parsedQuery.data,
		branchId
	});

	return paginated(
		result.items,
		{
			page: result.page,
			limit: result.limit,
			total: result.total,
			sortField: 'locationId',
			sortDirection: 'ASC'
		},
		'Stock balances retrieved successfully'
	);
};
