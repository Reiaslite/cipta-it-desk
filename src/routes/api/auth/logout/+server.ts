import type { RequestHandler } from '@sveltejs/kit';
import { clearSessionCookie, revokeSession } from '../../../../lib/server/auth/session';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	if (locals.sessionId) {
		await revokeSession(locals.sessionId);
	}
	clearSessionCookie(cookies);
	return Response.json({ ok: true });
};
