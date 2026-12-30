export type SortDirection = 'ASC' | 'DESC';

export interface PerformanceMeta {
	executionTime: string;
	strategy: string;
	optimized: boolean;
}

export interface PaginationMeta {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
	hasNext: boolean;
	hasPrev: boolean;
	sortField?: string;
	sortDirection?: SortDirection;
	period?: string;
	performance?: PerformanceMeta;
}

export interface ValidationDetail {
	field: string;
	message: string;
}

export interface ApiSuccessResponse<T> {
	statusCode: number;
	success: true;
	message: string;
	data: T;
	meta?: PaginationMeta;
}

export interface ApiErrorResponse {
	statusCode: number;
	success: false;
	error: string;
	message: string;
	details?: ValidationDetail[];
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
