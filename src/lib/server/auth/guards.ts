import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import type { UserRole } from '../../../app';

export function requireUser(event: RequestEvent) {
	if (!event.locals.user) {
		if (event.url.pathname.startsWith('/api/')) {
			error(401, 'Unauthorized');
		}
		redirect(303, '/login');
	}
	return event.locals.user;
}

export function requireRole(event: RequestEvent, allowedRoles: readonly UserRole[]) {
	const user = requireUser(event);
	if (!allowedRoles.includes(user.role)) {
		error(403, 'Forbidden');
	}
	return user;
}
