import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '../../../../lib/server/auth/guards';
import { fail, ok } from '../../../../lib/server/http/response';
import { getServiceEventById } from '../../../../lib/server/services/service-events';

const idParamSchema = z.coerce.number().int().positive();

export const GET: RequestHandler = async (event) => {
	requireUser(event);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid service event ID', 400);
	}

	const row = await getServiceEventById(idResult.data);
	if (!row) {
		return fail('Service event not found', 404);
	}

	return ok(row, 'Service event retrieved successfully');
};
