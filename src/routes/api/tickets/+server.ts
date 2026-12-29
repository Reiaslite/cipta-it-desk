import type { RequestHandler } from '@sveltejs/kit';
import { requireUser } from '../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../lib/server/db/errors';
import { created, fail, paginated, validationFail } from '../../../lib/server/http/response';
import { createTicket, listTickets } from '../../../lib/server/services/tickets';
import { createTicketSchema, listTicketsQuerySchema } from '../../../lib/server/validation/ticket';

export const GET: RequestHandler = async (event) => {
	const currentUser = requireUser(event);

	const rawQuery = Object.fromEntries(event.url.searchParams.entries());
	const parsedQuery = listTicketsQuerySchema.safeParse(rawQuery);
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

	const result = await listTickets({
		...parsedQuery.data,
		branchId
	});

	return paginated(
		result.items,
		{
			page: result.page,
			limit: result.limit,
			total: result.total,
			sortField: 'createdAt',
			sortDirection: 'DESC'
		},
		'Tickets retrieved successfully'
	);
};

export const POST: RequestHandler = async (event) => {
	const currentUser = requireUser(event);

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = createTicketSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const ticket = await createTicket(currentUser.userId, parsed.data);
		return created(ticket, 'Ticket created successfully');
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid assetId: asset does not exist', 400);
		}
		throw err;
	}
};
