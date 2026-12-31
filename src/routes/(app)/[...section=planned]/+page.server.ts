import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

const PLANNED_SECTIONS: Record<string, { title: string; milestone: string; summary: string }> = {
	assets: {
		title: 'Assets & Device Telemetry',
		milestone: 'Frontend Milestone 3',
		summary: 'Manage branch assets, assignments, device enrollment tokens, and hardware reports.'
	},
	tickets: {
		title: 'Tickets',
		milestone: 'Frontend Milestone 4',
		summary: 'Track support requests, assign technicians, and post status updates.'
	},
	'service-events': {
		title: 'Service History',
		milestone: 'Frontend Milestone 4',
		summary: 'Browse repairs, cleaning, diagnostics, and preventive maintenance logs.'
	},
	inventory: {
		title: 'Inventory & Stock Movements',
		milestone: 'Frontend Milestone 5',
		summary: 'Monitor stock balances, low-stock alerts, receipts, transfers, and asset parts.'
	},
	'admin/branches': {
		title: 'Branch Management',
		milestone: 'Frontend Milestone 6',
		summary: 'Create, update, and toggle active status across company branches.'
	},
	'admin/users': {
		title: 'User Management',
		milestone: 'Frontend Milestone 6',
		summary: 'Manage user accounts, branch assignments, roles, and password resets.'
	}
};

export const load: PageServerLoad = ({ url }) => {
	const slug = url.pathname.replace(/^\/+|\/+$/g, '');
	const planned = PLANNED_SECTIONS[slug];

	if (!planned || url.pathname.startsWith('/api/')) {
		error(404, 'Page not found');
	}

	return {
		path: `/${slug}`,
		...planned
	};
};
