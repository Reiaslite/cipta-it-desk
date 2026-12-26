import { clearSessionCookie } from '#lib/server/auth/session.ts';
import { json, type RequestHandler } from '@sveltejs/kit';

export const POST: RequestHandler = ({ cookies }) => {
	clearSessionCookie(cookies);
	return json({ ok: true });
};
