export function getPgErrorCode(err: unknown): string | null {
	if (!err || typeof err !== 'object') return null;
	if ('code' in err && typeof err.code === 'string') return err.code;
	if (
		'cause' in err &&
		err.cause &&
		typeof err.cause === 'object' &&
		'code' in err.cause &&
		typeof err.cause.code === 'string'
	) {
		return err.cause.code;
	}
	return null;
}
