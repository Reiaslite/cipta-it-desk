import type { Handle } from '@sveltejs/kit/hooks';
import { eq } from 'drizzle-orm';
import { db } from './lib/server/db';
import { users } from './lib/server/db/schema';
import {
	clearSessionCookie,
	SESSION_COOKIE_NAME,
	verifySessionToken
} from './lib/server/auth/session';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;

	const token = event.cookies.get(SESSION_COOKIE_NAME);
	if (token) {
		const payload = verifySessionToken(token);
		if (payload) {
			const [user] = await db
				.select({
					userId: users.userId,
					branchId: users.branchId,
					username: users.username,
					fullName: users.fullName,
					role: users.role,
					isActive: users.isActive
				})
				.from(users)
				.where(eq(users.userId, payload.userId));

			if (user && user.isActive) {
				if (user.isActive) {
					event.locals.user = {
						userId: user.userId,
						branchId: user.branchId,
						username: user.username,
						fullName: user.fullName,
						role: user.role
					};
				}
			} else {
				clearSessionCookie(event.cookies);
			}
		} else {
			clearSessionCookie(event.cookies);
		}
	}

	return resolve(event);
};
