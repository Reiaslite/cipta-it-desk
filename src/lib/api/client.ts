import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import type { ApiResponse, PaginationMeta, ValidationDetail } from '#lib/types/api.ts';

export type FieldErrors = Record<string, string>;

export type ApiClientResult<T> =
	| {
			ok: true;
			statusCode: number;
			message: string;
			data: T;
			meta?: PaginationMeta;
	  }
	| {
			ok: false;
			statusCode: number;
			error: string;
			message: string;
			fieldErrors: FieldErrors;
			details: ValidationDetail[];
	  };

export interface ApiFetchOptions {
	method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
	body?: unknown;
	headers?: Record<string, string>;
	fetch?: typeof globalThis.fetch;
	redirectOnUnauthorized?: boolean;
}

export function mapDetailsToFieldErrors(details?: ValidationDetail[]): FieldErrors {
	const fieldErrors: FieldErrors = {};
	if (!details) return fieldErrors;
	for (const item of details) {
		if (!fieldErrors[item.field]) {
			fieldErrors[item.field] = item.message;
		}
	}
	return fieldErrors;
}

export async function apiFetch<T>(
	url: string,
	options: ApiFetchOptions = {}
): Promise<ApiClientResult<T>> {
	const fetchFn = options.fetch ?? globalThis.fetch;
	const headers: Record<string, string> = {
		...options.headers
	};

	let bodyInit: string | undefined;
	if (options.body !== undefined) {
		headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
		bodyInit = JSON.stringify(options.body);
	}

	try {
		const res = await fetchFn(url, {
			method: options.method ?? 'GET',
			headers,
			body: bodyInit,
			credentials: 'same-origin'
		});

		const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;

		if (
			res.status === 401 &&
			options.redirectOnUnauthorized !== false &&
			typeof window !== 'undefined'
		) {
			await goto(resolve('/login'));
		}

		if (json && json.success) {
			return {
				ok: true,
				statusCode: json.statusCode,
				message: json.message,
				data: json.data,
				meta: json.meta
			};
		}

		const details = json && !json.success && json.details ? json.details : [];
		return {
			ok: false,
			statusCode: json?.statusCode ?? res.status,
			error: json && !json.success ? json.error : res.statusText || 'Error',
			message: json?.message ?? 'Request failed',
			fieldErrors: mapDetailsToFieldErrors(details),
			details
		};
	} catch {
		return {
			ok: false,
			statusCode: 0,
			error: 'Network Error',
			message: 'Unable to reach the server. Please check your connection.',
			fieldErrors: {},
			details: []
		};
	}
}
