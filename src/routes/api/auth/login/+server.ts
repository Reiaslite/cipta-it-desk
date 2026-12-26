import { json, type RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '../../../../lib/server/db';
import { users } from '../../../../lib/server/db/schema';
import { verifyPassword } from '../../../../lib/server/auth/password';
import { setSessionCookie } from '../../../../lib/server/auth/session';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const raw: unknown = await request.json().catch(() => null);
	const body = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
	const username = typeof body?.username === 'string' ? body.username.trim() : '';
	const password = typeof body?.password === 'string' ? body.password : '';

	if (!username || !password) {
		return json(
			{
				error: 'Username and password are required'
			},
			{ status: 400 }
		);
	}

	const [user] = await db.select().from(users).where(eq(users.username, username));

	if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
		return json(
			{
				error: 'Invalid username or password'
			},
			{ status: 400 }
		);
	}

	setSessionCookie(cookies, user.userId);

	return json({
		message: 'Login Successfull',
		data: {
			userId: user.userId,
			username: user.username,
			isActive: user.isActive,
			fullName: user.fullName,
			branchId: user.branchId
		}
	});
};
