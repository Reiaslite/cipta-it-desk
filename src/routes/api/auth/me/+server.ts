import { requireUser } from '#lib/server/auth/guards.ts';
import { ok } from '#lib/server/http/response.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = (event) => {
	const user = requireUser(event);
	return ok(user, 'Current user retrieved successfully');
};
