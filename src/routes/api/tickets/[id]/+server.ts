import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '../../../../lib/server/auth/guards';
import { fail, ok } from '../../../../lib/server/http/response';
import { getTicketById } from '../../../../lib/server/services/tickets';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid ticket ID', 400);
	}

	const ticket = await getTicketById(idResult.data);
	if (!ticket) {
		return fail('Ticket not found', 404);
	}

	return ok(ticket, 'Ticket retrieved successfully');
};
