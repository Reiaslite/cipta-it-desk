import { loadDashboardData } from '#lib/api/dashboard.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, parent, url }) => {
	const { user } = await parent();
	return loadDashboardData({
		user,
		branchParam: url.searchParams.get('branchId'),
		fetch
	});
};
