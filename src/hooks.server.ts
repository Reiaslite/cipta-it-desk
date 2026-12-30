import type { Handle } from '@sveltejs/kit/hooks';
import { and, eq, gt } from 'drizzle-orm';
import { db } from './lib/server/db';
import { sessions, users } from './lib/server/db/schema';
import {
	clearSessionCookie,
	SESSION_ACTIVITY_THROTTLE_MS,
	SESSION_COOKIE_NAME,
	touchSessionActivity,
	verifySessionCookieToken
} from './lib/server/auth/session';
import { fail } from './lib/server/http/response';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.sessionId = null;

	const token = event.cookies.get(SESSION_COOKIE_NAME);
	if (token) {
		const sessionId = verifySessionCookieToken(token);
		if (sessionId) {
			const now = new Date();
			const [row] = await db
				.select({
					sessionId: sessions.sessionId,
					lastActivity: sessions.lastActivity,
					userId: users.userId,
					branchId: users.branchId,
					username: users.username,
					fullName: users.fullName,
					role: users.role,
					isActive: users.isActive
				})
				.from(sessions)
				.innerJoin(users, eq(sessions.userId, users.userId))
				.where(
					and(
						eq(sessions.sessionId, sessionId),
						eq(sessions.revoked, false),
						gt(sessions.expiresAt, now)
					)
				);

			if (row && row.isActive) {
				event.locals.sessionId = row.sessionId;
				event.locals.user = {
					userId: row.userId,
					branchId: row.branchId,
					username: row.username,
					fullName: row.fullName,
					role: row.role
				};

				if (now.getTime() - row.lastActivity.getTime() > SESSION_ACTIVITY_THROTTLE_MS) {
					await touchSessionActivity(row.sessionId);
				}
			} else {
				clearSessionCookie(event.cookies);
			}
		} else {
			clearSessionCookie(event.cookies);
		}
	}

	const response = await resolve(event);

	if (
		event.url.pathname.startsWith('/api/') &&
		(response.status === 401 || response.status === 403)
	) {
		const payload: unknown = await response
			.clone()
			.json()
			.catch(() => null);
		if (payload && typeof payload === 'object' && !('success' in payload)) {
			const msg =
				'message' in payload && typeof payload.message === 'string'
					? payload.message
					: response.status === 401
						? 'Unauthorized'
						: 'Forbidden';
			return fail(msg, response.status);
		}
	}

	return response;
};
