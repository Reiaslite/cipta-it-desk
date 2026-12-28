import type { z } from 'zod';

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

const HTTP_ERROR_LABELS: Record<number, string> = {
	400: 'Bad Request',
	401: 'Unauthorized',
	403: 'Forbidden',
	404: 'Not Found',
	409: 'Conflict',
	422: 'Unprocessable Entity',
	500: 'Internal Server Error',
	503: 'Service Unavailable'
};

export function ok<T>(data: T, message = 'Success', statusCode = 200, meta?: PaginationMeta) {
	const body: ApiSuccessResponse<T> = {
		statusCode,
		success: true,
		message,
		data,
		...(meta ? { meta } : {})
	};
	return Response.json(body, { status: statusCode });
}

export function created<T>(data: T, message = 'Created') {
	return ok(data, message, 201);
}

export function paginated<T>(
	data: T,
	options: {
		page: number;
		limit: number;
		total: number;
		sortField?: string;
		sortDirection?: SortDirection;
		period?: string;
		performance?: PerformanceMeta;
	},
	message = 'Data retrieved successfully'
) {
	const totalPages = Math.max(1, Math.ceil(options.total / options.limit));
	const meta: PaginationMeta = {
		page: options.page,
		limit: options.limit,
		total: options.total,
		totalPages,
		hasNext: options.page < totalPages,
		hasPrev: options.page > 1,
		...(options.sortField ? { sortField: options.sortField } : {}),
		...(options.sortDirection ? { sortDirection: options.sortDirection } : {}),
		...(options.period ? { period: options.period } : {}),
		...(options.performance ? { performance: options.performance } : {})
	};

	return ok(data, message, 200, meta);
}

export function fail(
	message: string,
	statusCode = 400,
	error = HTTP_ERROR_LABELS[statusCode] ?? 'Error',
	details?: ValidationDetail[]
) {
	const body: ApiErrorResponse = {
		statusCode,
		success: false,
		error,
		message,
		...(details && details.length > 0 ? { details } : {})
	};
	return Response.json(body, { status: statusCode });
}

export function validationFail(
	zodError: z.ZodError,
	message = 'Validation Failed',
	statusCode = 400
) {
	const details: ValidationDetail[] = zodError.issues.map((issue) => ({
		field: issue.path.join('.') || 'body',
		message: issue.message
	}));
	return fail(message, statusCode, HTTP_ERROR_LABELS[statusCode] ?? 'Bad Request', details);
}
