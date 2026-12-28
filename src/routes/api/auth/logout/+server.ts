import type { RequestHandler } from '@sveltejs/kit';
import { clearSessionCookie, revokeSession } from '../../../../lib/server/auth/session';
import { ok } from '../../../../lib/server/http/response';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	if (locals.sessionId) {
		await revokeSession(locals.sessionId);
	}
	clearSessionCookie(cookies);
	return ok(null, 'Logout successful');
};
