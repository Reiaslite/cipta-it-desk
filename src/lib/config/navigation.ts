import type { IconName } from '#lib/types/ui.ts';
import type { UserRole } from '#lib/types/models.ts';

export interface NavItem {
	label: string;
	href: string;
	icon: IconName;
	roles: readonly UserRole[] | 'all';
	primaryMobile?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
	{
		label: 'Overview',
		href: '/',
		icon: 'dashboard',
		roles: 'all',
		primaryMobile: true
	},
	{
		label: 'Tickets',
		href: '/tickets',
		icon: 'ticket',
		roles: 'all',
		primaryMobile: true
	},
	{
		label: 'Assets',
		href: '/assets',
		icon: 'laptop',
		roles: 'all',
		primaryMobile: true
	},
	{
		label: 'Inventory',
		href: '/inventory',
		icon: 'package',
		roles: ['super_admin', 'admin', 'manager', 'operator', 'accounting', 'auditor', 'owner'],
		primaryMobile: true
	},
	{
		label: 'Service Log',
		href: '/service-events',
		icon: 'wrench',
		roles: ['super_admin', 'admin', 'manager', 'operator', 'auditor', 'owner']
	},
	{
		label: 'Branches',
		href: '/admin/branches',
		icon: 'building',
		roles: ['super_admin', 'admin']
	},
	{
		label: 'Users',
		href: '/admin/users',
		icon: 'users',
		roles: ['super_admin', 'admin', 'manager', 'auditor', 'owner']
	}
];

export const GLOBAL_BRANCH_ROLES: readonly UserRole[] = ['super_admin', 'owner', 'auditor'];

export const TELEMETRY_ROLES: readonly UserRole[] = ['super_admin', 'admin', 'operator', 'auditor'];

export function getNavForRole(role: UserRole): NavItem[] {
	return NAV_ITEMS.filter((item) => item.roles === 'all' || item.roles.includes(role));
}

export function canAccessNavHref(role: UserRole, href: string): boolean {
	const item = NAV_ITEMS.find((entry) => entry.href === href);
	if (!item) return false;
	return item.roles === 'all' || item.roles.includes(role);
}
