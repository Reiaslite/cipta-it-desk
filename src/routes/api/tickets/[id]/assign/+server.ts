import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '../../../../../lib/server/auth/guards';
import { getPgErrorCode } from '../../../../../lib/server/db/errors';
import { fail, ok, validationFail } from '../../../../../lib/server/http/response';
import { assignTicket } from '../../../../../lib/server/services/tickets';
import { assignTicketSchema } from '../../../../../lib/server/validation/ticket';

const idParamSchema = z.coerce.number().int().positive();

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin', 'manager', 'operator']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid ticket ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = assignTicketSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	try {
		const updated = await assignTicket(idResult.data, parsed.data.assigneeId);
		if (!updated) {
			return fail('Ticket not found', 404);
		}
		const message =
			parsed.data.assigneeId === null
				? 'Ticket unassigned successfully'
				: 'Ticket assigned successfully';
		return ok(updated, message);
	} catch (err) {
		if (getPgErrorCode(err) === '23503') {
			return fail('Invalid assigneeId: user does not exist', 400);
		}
		throw err;
	}
};
