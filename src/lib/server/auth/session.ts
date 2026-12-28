import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { AUTH_SECRET } from '$app/env/private';
import { db } from '../db';
import { sessions } from '../db/schema';

export const SESSION_COOKIE_NAME = 'itdesk_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const SESSION_ACTIVITY_THROTTLE_MS = 60 * 1000; // 1 minute

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(data: string): string {
	return createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
}

export function signSessionId(sessionId: string): string {
	return `${sessionId}.${sign(sessionId)}`;
}

export function verifySessionCookieToken(token: string): string | null {
	const [sessionId, sig] = token.split('.');
	if (!sessionId || !sig || !UUID_RE.test(sessionId)) return null;

	const expectedSig = sign(sessionId);
	const a = Buffer.from(sig);
	const b = Buffer.from(expectedSig);
	if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

	return sessionId;
}

export function parseUserAgent(userAgent: string | null): {
	deviceType: string;
	deviceName: string;
	platform: string;
} {
	if (!userAgent) {
		return { deviceType: 'unknown', deviceName: 'Unknown', platform: 'Unknown' };
	}

	const ua = userAgent.toLowerCase();

	let platform = 'Unknown';
	if (ua.includes('android')) platform = 'Android';
	else if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) platform = 'iOS';
	else if (ua.includes('windows')) platform = 'Windows';
	else if (ua.includes('mac os x') || ua.includes('macintosh')) platform = 'macOS';
	else if (ua.includes('linux')) platform = 'Linux';

	let deviceType = 'desktop';
	if (/bot|crawl|spider|curl|wget|postman|insomnia/.test(ua)) deviceType = 'bot';
	else if (/ipad|tablet/.test(ua) || (ua.includes('android') && !ua.includes('mobile')))
		deviceType = 'tablet';
	else if (/mobile|iphone|ipod|android/.test(ua)) deviceType = 'mobile';

	let browser = 'Unknown';
	if (ua.includes('edg/')) browser = 'Edge';
	else if (ua.includes('opr/') || ua.includes('opera')) browser = 'Opera';
	else if (ua.includes('chrome/') && !ua.includes('edg/')) browser = 'Chrome';
	else if (ua.includes('firefox/')) browser = 'Firefox';
	else if (ua.includes('safari/') && !ua.includes('chrome/')) browser = 'Safari';
	else if (ua.includes('curl/')) browser = 'curl';

	const deviceName =
		browser !== 'Unknown' && platform !== 'Unknown'
			? `${browser} on ${platform}`
			: browser !== 'Unknown'
				? browser
				: platform;

	return { deviceType, deviceName, platform };
}

export async function createSession(params: {
	userId: number;
	ipAddress: string | null;
	userAgent: string | null;
}) {
	const now = new Date();
	const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);
	const { deviceType, deviceName, platform } = parseUserAgent(params.userAgent);

	const [session] = await db
		.insert(sessions)
		.values({
			userId: params.userId,
			createdAt: now,
			expiresAt,
			ipAddress: params.ipAddress,
			userAgent: params.userAgent,
			revoked: false,
			deviceType,
			deviceName,
			platform,
			lastActivity: now
		})
		.returning({
			sessionId: sessions.sessionId,
			expiresAt: sessions.expiresAt
		});

	return session;
}

export async function revokeSession(sessionId: string) {
	await db.update(sessions).set({ revoked: true }).where(eq(sessions.sessionId, sessionId));
}

export async function touchSessionActivity(sessionId: string) {
	await db
		.update(sessions)
		.set({ lastActivity: new Date() })
		.where(eq(sessions.sessionId, sessionId));
}

export function setSessionCookie(cookies: Cookies, sessionId: string, expiresAt: Date) {
	cookies.set(SESSION_COOKIE_NAME, signSessionId(sessionId), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		expires: expiresAt
	});
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}
