export type UserRole =
	| 'super_admin'
	| 'accounting'
	| 'admin'
	| 'auditor'
	| 'manager'
	| 'intern'
	| 'operator'
	| 'owner'
	| 'sales';

export type AssetStatus = 'active' | 'in_repair' | 'spare' | 'retired';
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';
export type TicketEventType =
	'opened' | 'first_response' | 'in_progress' | 'resolved' | 'reopened' | 'comment';
export type TicketStatus = Exclude<TicketEventType, 'comment'>;
export type ServiceType = 'cleaning' | 'diagnosis' | 'repair' | 'replacement' | 'installation';
export type MovementType = 'receipt' | 'issue' | 'return' | 'transfer' | 'adjustment';

export interface SessionUser {
	userId: number;
	branchId: number;
	username: string;
	fullName: string;
	role: UserRole;
}

export interface BranchDto {
	branchId: number;
	code: string;
	name: string;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface UserDto {
	userId: number;
	branchId: number;
	username: string;
	fullName: string;
	role: UserRole;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface AssetDto {
	assetId: number;
	assetTag: string;
	branchId: number;
	assignedTo: number | null;
	locationNote: string | null;
	status: AssetStatus;
	retiredAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface TicketDto {
	id: number;
	assetId: number;
	branchId: number;
	assetTag: string;
	reporterId: number;
	assigneeId: number | null;
	issue: string;
	priority: TicketPriority;
	createdAt: string;
	status: TicketStatus;
}

export interface StockBalanceDto {
	locationId: number;
	locationName: string;
	branchId: number;
	productId: number;
	sku: string;
	productName: string;
	baseUnit: string;
	balance: number;
	reorderAt: number | null;
	lowStock: boolean;
}

export interface DeviceReportDto {
	reportId: string;
	assetId: number;
	collectedAt: string;
	receivedAt: string;
	hostname: string | null;
	osName: string | null;
	osVersion: string | null;
	cpuModel: string | null;
	totalRamBytes: number | null;
	systemDriveFreeBytes: number | null;
	diskHealth: string | null;
	hardwareDetails: Record<string, unknown>;
}
