import { requireUser } from '#lib/server/auth/guards.ts';
import { json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = (event) => {
	const user = requireUser(event);
	return json({ data: user });
};
