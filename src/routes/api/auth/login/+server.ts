import type { RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '../../../../lib/server/db';
import { users } from '../../../../lib/server/db/schema';
import { verifyPassword } from '../../../../lib/server/auth/password';
import { createSession, setSessionCookie } from '../../../../lib/server/auth/session';
import { fail, ok } from '../../../../lib/server/http/response';

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
	const raw: unknown = await request.json().catch(() => null);
	const body = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
	const username = typeof body?.username === 'string' ? body.username.trim() : '';
	const password = typeof body?.password === 'string' ? body.password : '';

	if (!username || !password) {
		return fail('Username and password are required', 400);
	}

	const [user] = await db.select().from(users).where(eq(users.username, username));

	if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
		return fail('Invalid username or password', 401);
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

	return ok(
		{
			userId: user.userId,
			username: user.username,
			isActive: user.isActive,
			fullName: user.fullName,
			branchId: user.branchId,
			role: user.role
		},
		'Login successful'
	);
};
