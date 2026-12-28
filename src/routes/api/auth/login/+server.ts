import type { RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '../../../../lib/server/db';
import { users } from '../../../../lib/server/db/schema';
import { verifyPassword } from '../../../../lib/server/auth/password';
import { createSession, setSessionCookie } from '../../../../lib/server/auth/session';

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
	const raw: unknown = await request.json().catch(() => null);
	const body = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
	const username = typeof body?.username === 'string' ? body.username.trim() : '';
	const password = typeof body?.password === 'string' ? body.password : '';

	if (!username || !password) {
		return Response.json(
			{
				error: 'Username and password are required'
			},
			{ status: 400 }
		);
	}

	const [user] = await db.select().from(users).where(eq(users.username, username));

	if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
		return Response.json(
			{
				error: 'Invalid username or password'
			},
			{ status: 401 }
		);
	}

	let clientIp: string | null =
		request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
	if (!clientIp) {
		try {
			clientIp = getClientAddress();
		} catch {
			clientIp = null;
		}
	}

	const session = await createSession({
		userId: user.userId,
		ipAddress: clientIp,
		userAgent: request.headers.get('user-agent')
	});

	setSessionCookie(cookies, session.sessionId, session.expiresAt);

	return Response.json({
		message: 'Login Successful',
		data: {
			userId: user.userId,
			username: user.username,
			isActive: user.isActive,
			fullName: user.fullName,
			branchId: user.branchId
		}
	});
};
