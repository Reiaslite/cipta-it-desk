// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { userRole } from '#lib/server/db/schema';

export type UserRole = (typeof userRole.enumValues)[number];

export interface SessionUser {
	userId: number;
	branchId: number;
	username: string;
	fullName: string;
	role: UserRole;
}

declare global {
	namespace App {
		interface Locals {
			user: SessionUser | null;
			sessionId: string | null;
		}
	}
}

export {};
