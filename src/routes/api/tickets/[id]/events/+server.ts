import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '../../../../../lib/server/auth/guards';
import { fail, created, validationFail } from '../../../../../lib/server/http/response';
import { appendTicketEvent } from '../../../../../lib/server/services/tickets';
import { addTicketEventSchema } from '../../../../../lib/server/validation/ticket';

const idParamSchema = z.coerce.number().int().positive();

export const POST: RequestHandler = async (event) => {
	const currentUser = requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid ticket ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = addTicketEventSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	const result = await appendTicketEvent(idResult.data, currentUser.userId, parsed.data);
	if (!result) {
		return fail('Ticket not found', 404);
	}

	return created(result, 'Ticket event added successfully');
};
