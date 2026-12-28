import type { RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { requireRole } from '../../../../../lib/server/auth/guards';
import { fail, ok, validationFail } from '../../../../../lib/server/http/response';
import { resetUserPassword } from '../../../../../lib/server/services/user';
import { resetPasswordSchema } from '../../../../../lib/server/validation/user';

const idParamSchema = z.coerce.number().int().positive();

export const PATCH: RequestHandler = async (event) => {
	requireRole(event, ['super_admin', 'admin']);

	const idResult = idParamSchema.safeParse(event.params.id);
	if (!idResult.success) {
		return fail('Invalid user ID', 400);
	}

	const raw: unknown = await event.request.json().catch(() => null);
	const parsed = resetPasswordSchema.safeParse(raw);
	if (!parsed.success) {
		return validationFail(parsed.error);
	}

	const updated = await resetUserPassword(idResult.data, parsed.data.password);
	if (!updated) {
		return fail('User not found', 404);
	}

	return ok(updated, 'Password reset successfully');
};
