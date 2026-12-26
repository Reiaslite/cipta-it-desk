import { createHmac, timingSafeEqual } from 'crypto';
import type { Cookies } from '@sveltejs/kit';
import { AUTH_SECRET } from '$app/env/private';

export const SESSION_COOKIE_NAME = 'itdesk_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

type SessionPayload = {
	userId: number;
	exp: number;
};

function sign(data: string): string {
	return createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
}

export function createSessionToken(userId: number): string {
	const payload: SessionPayload = {
		userId,
		exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
	};
	const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
	return `${encoded}.${sign(encoded)}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
	const [encoded, sig] = token.split('.');
	if (!encoded || !sig) return null;

	const expectedSig = sign(encoded);
	const a = Buffer.from(sig);
	const b = Buffer.from(expectedSig);
	if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

	try {
		const payload = JSON.parse(
			Buffer.from(encoded, 'base64url').toString('utf8')
		) as SessionPayload;
		if (!payload.userId || payload.exp < Math.floor(Date.now() / 1000)) return null;
		return payload;
	} catch {
		return null;
	}
}

export function setSessionCookie(cookies: Cookies, userId: number) {
	cookies.set(SESSION_COOKIE_NAME, createSessionToken(userId), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: SESSION_TTL_SECONDS
	});
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}
