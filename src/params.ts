import { defineParams } from '@sveltejs/kit/params';

const PLANNED_PATHS = new Set([
	'assets',
	'tickets',
	'service-events',
	'inventory',
	'admin/branches',
	'admin/users'
]);

export const params = defineParams({
	planned: (param) => {
		const clean = param.replace(/^\/+|\/+$/g, '');
		return PLANNED_PATHS.has(clean) ? clean : undefined;
	}
});
