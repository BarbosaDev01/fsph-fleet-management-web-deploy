import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';
import { ApiError } from '@/shared/api/result';

// Contracts preserved from the adapted FleetImportController. Requests share the
// application's API prefix, JWT handling and ProblemDetail error reporting.
const counts = {
  vehicleCount: z.number().int().nonnegative(),
  driverCount: z.number().int().nonnegative(),
  supplierCount: z.number().int().nonnegative(),
  linkCount: z.number().int().nonnegative(),
};
const issueSchema = z.object({
  sheet: z.string(),
  row: z.number().int(),
  field: z.string(),
  value: z.string(),
  severity: z.string(),
  error: z.string(),
  correction: z.string(),
});
const previewSchema = z.object({
  ...counts,
  validationToken: z.string().nullable(),
  canImport: z.boolean(),
  errorCount: z.number().int().nonnegative(),
  issues: z.array(issueSchema),
  rows: z.record(z.string(), z.array(z.record(z.string(), z.string()))),
});
const outcomeSchema = z.object({
  ...counts,
  imported: z.boolean(),
  message: z.string(),
  importId: z.string().nullable(),
  actorUserId: z.string(),
  importedAt: z.string().nullable(),
  issues: z.array(issueSchema),
});
const runSchema = z.object({
  ...counts,
  id: z.string(),
  fileSha256: z.string(),
  actorUserId: z.string(),
  importedAt: z.string(),
});
export type ImportIssue = z.infer<typeof issueSchema>;
export type ImportPreview = z.infer<typeof previewSchema>;
export type ImportOutcome = z.infer<typeof outcomeSchema>;
export type ImportRun = z.infer<typeof runSchema>;
export const importHistoryKey = ['fleet-imports'] as const;
const endpoint = '/api/v1/fleet-imports';

function multipart(file: File, validationToken?: string) {
  const form = new FormData();
  form.append('file', file, file.name);
  if (validationToken) form.append('validationToken', validationToken);
  return { method: 'POST', body: form };
}

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success)
    throw new ApiError(502, { detail: 'A resposta da importação tem um formato incompatível.' });
  return result.data;
}

async function json<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  const response = await apiRequest(path, init);
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) throw new ApiError(response.status, body);
  return parse(schema, body);
}

async function workbook(path: string, init?: RequestInit) {
  const response = await apiRequest(path, {
    ...init,
    headers: { Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  });
  if (!response.ok)
    throw new ApiError(response.status, await response.json().catch(() => undefined));
  return response.blob();
}

export const fleetImportApi = {
  template: () => workbook(`${endpoint}/template`),
  report: (file: File) => workbook(`${endpoint}/report`, multipart(file)),
  validate: (file: File) => json(`${endpoint}/validate`, previewSchema, multipart(file)),
  history: (signal?: AbortSignal) => json(endpoint, z.array(runSchema), { signal }),
  async confirm(file: File, validationToken: string): Promise<ImportOutcome> {
    const response = await apiRequest(`${endpoint}/confirm`, multipart(file, validationToken));
    const body: unknown = await response.json().catch(() => undefined);
    const outcome = outcomeSchema.safeParse(body);
    // A stale validation or a changed workbook is a normal rejected import.
    // Other conflicts still use the existing ProblemDetail contract.
    if (!response.ok && !(response.status === 409 && outcome.success && !outcome.data.imported))
      throw new ApiError(response.status, body);
    return parse(outcomeSchema, body);
  },
};
