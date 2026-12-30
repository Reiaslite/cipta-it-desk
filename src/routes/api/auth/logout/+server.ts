import type { RequestHandler } from '@sveltejs/kit';
import { clearSessionCookie, revokeSession } from '#lib/server/auth/session.ts';
import { ok } from '#lib/server/http/response.ts';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	if (locals.sessionId) {
		await revokeSession(locals.sessionId);
	}
	clearSessionCookie(cookies);
	return ok(null, 'Logout successful');
};
