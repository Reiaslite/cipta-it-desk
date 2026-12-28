import z from 'zod';

export const issueCredentialSchema = z.object({
	assetId: z.number().int().positive()
});

export type IssueCredentialInput = z.infer<typeof issueCredentialSchema>;
