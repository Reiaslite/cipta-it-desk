import { apiFetch } from '#lib/api/client.ts';
import { canAccessNavHref, GLOBAL_BRANCH_ROLES, TELEMETRY_ROLES } from '#lib/config/navigation.ts';
import type {
	AssetDto,
	AssetStatus,
	BranchDto,
	DeviceReportDto,
	SessionUser,
	StockBalanceDto,
	TicketDto
} from '#lib/types/models.ts';

export const ASSET_STATUS_ORDER: readonly AssetStatus[] = [
	'active',
	'in_repair',
	'spare',
	'retired'
];

export interface DashboardListSection<T> {
	items: T[];
	total: number;
	error: string | null;
}

export interface DashboardAssetSummary {
	counts: Record<AssetStatus, number>;
	total: number;
	error: string | null;
}

export interface DashboardPayload {
	loadedAt: number;
	selectedBranchId: number | null;
	canFilterBranch: boolean;
	canViewInventory: boolean;
	canViewTelemetry: boolean;
	branches: {
		items: BranchDto[];
		error: string | null;
	};
	assetSummary: DashboardAssetSummary;
	openedTickets: DashboardListSection<TicketDto>;
	urgentTickets: DashboardListSection<TicketDto>;
	lowStockAlerts: DashboardListSection<StockBalanceDto> | null;
	telemetryReports: DashboardListSection<DeviceReportDto> | null;
}

export function parseBranchFilterParam(raw: string | null, allowGlobal: boolean): number | null {
	if (!allowGlobal || !raw) return null;
	if (!/^\d+$/.test(raw.trim())) return null;
	const parsed = Number(raw.trim());
	return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function loadDashboardData(options: {
	user: SessionUser;
	branchParam: string | null;
	fetch: typeof globalThis.fetch;
}): Promise<DashboardPayload> {
	const { user, branchParam, fetch } = options;

	const canFilterBranch = GLOBAL_BRANCH_ROLES.includes(user.role);
	const canViewInventory = canAccessNavHref(user.role, '/inventory');
	const canViewTelemetry = TELEMETRY_ROLES.includes(user.role);

	const selectedBranchId = parseBranchFilterParam(branchParam, canFilterBranch);
	const branchQuery = selectedBranchId ? `&branchId=${selectedBranchId}` : '';

	const [branchesRes, assetResults, openedTicketsRes, urgentTicketsRes, lowStockRes, telemetryRes] =
		await Promise.all([
			apiFetch<BranchDto[]>('/api/branches?active=true', { fetch }),
			Promise.all(
				ASSET_STATUS_ORDER.map((status) =>
					apiFetch<AssetDto[]>(`/api/assets?status=${status}&limit=1${branchQuery}`, { fetch })
				)
			),
			apiFetch<TicketDto[]>(`/api/tickets?status=opened&limit=5${branchQuery}`, { fetch }),
			apiFetch<TicketDto[]>(`/api/tickets?priority=urgent&limit=5${branchQuery}`, { fetch }),
			canViewInventory
				? apiFetch<StockBalanceDto[]>(
						`/api/inventory/balances?lowStockOnly=true&limit=5${branchQuery}`,
						{ fetch }
					)
				: Promise.resolve(null),
			canViewTelemetry
				? apiFetch<DeviceReportDto[]>('/api/devices/reports?limit=5', { fetch })
				: Promise.resolve(null)
		]);

	const counts: Record<AssetStatus, number> = {
		active: 0,
		in_repair: 0,
		spare: 0,
		retired: 0
	};
	let assetError: string | null = null;
	ASSET_STATUS_ORDER.forEach((status, index) => {
		const res = assetResults[index];
		if (res.ok) {
			counts[status] = res.meta?.total ?? res.data.length;
		} else {
			assetError = assetError ?? res.message;
		}
	});

	const totalAssets = ASSET_STATUS_ORDER.reduce((sum, status) => sum + counts[status], 0);

	return {
		loadedAt: Date.now(),
		selectedBranchId,
		canFilterBranch,
		canViewInventory,
		canViewTelemetry,
		branches: branchesRes.ok
			? { items: branchesRes.data, error: null }
			: { items: [], error: branchesRes.message },
		assetSummary: {
			counts,
			total: totalAssets,
			error: assetError
		},
		openedTickets: openedTicketsRes.ok
			? {
					items: openedTicketsRes.data,
					total: openedTicketsRes.meta?.total ?? openedTicketsRes.data.length,
					error: null
				}
			: { items: [], total: 0, error: openedTicketsRes.message },
		urgentTickets: urgentTicketsRes.ok
			? {
					items: urgentTicketsRes.data,
					total: urgentTicketsRes.meta?.total ?? urgentTicketsRes.data.length,
					error: null
				}
			: { items: [], total: 0, error: urgentTicketsRes.message },
		lowStockAlerts: lowStockRes
			? lowStockRes.ok
				? {
						items: lowStockRes.data,
						total: lowStockRes.meta?.total ?? lowStockRes.data.length,
						error: null
					}
				: { items: [], total: 0, error: lowStockRes.message }
			: null,
		telemetryReports: telemetryRes
			? telemetryRes.ok
				? {
						items: telemetryRes.data,
						total: telemetryRes.meta?.total ?? telemetryRes.data.length,
						error: null
					}
				: { items: [], total: 0, error: telemetryRes.message }
			: null
	};
}
