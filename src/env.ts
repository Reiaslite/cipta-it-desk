import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'The database connection string.' },
	AUTH_SECRET: { description: 'Secret key for signing session cookies.' }
});
