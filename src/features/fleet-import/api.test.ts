import { authToken } from '@/shared/api/auth-token';
import { ApiError } from '@/shared/api/result';
import { fleetImportApi } from './api';

const file = new File(['workbook'], 'frota.xlsx');
const counts = { vehicleCount: 1, driverCount: 2, supplierCount: 0, linkCount: 0 };
const outcome = {
  ...counts,
  imported: false,
  message: 'A planilha foi alterada após a validação.',
  importId: null,
  importedAt: null,
  actorUserId: 'admin-id',
  issues: [],
};

afterAll(() => vi.unstubAllGlobals());

it('sends the reviewed workbook and validation token with the shared session', async () => {
  authToken.set('existing-token');
  const fetch = vi.fn(async (request: Request) => {
    expect(new URL(request.url).pathname).toBe('/api/v1/fleet-imports/confirm');
    expect(request.headers.get('Authorization')).toBe('Bearer existing-token');
    expect(request.method).toBe('POST');
    const body = await request.text();
    expect(body).toContain('name="validationToken"\r\n\r\nactor-bound-token');
    expect(body).toContain('filename="frota.xlsx"');
    expect(body).toContain('workbook');
    return Response.json({ ...outcome, imported: true, message: 'Importado.' });
  });
  vi.stubGlobal('fetch', fetch);
  expect((await fleetImportApi.confirm(file, 'actor-bound-token')).imported).toBe(true);
  expect(fetch).toHaveBeenCalledOnce();
  expect(authToken.get()).toBe('existing-token');
});

it('returns rejected import details on 409 instead of treating them as a successful import', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(outcome, { status: 409 })),
  );
  expect(await fleetImportApi.confirm(file, 'old-token')).toMatchObject({
    imported: false,
    message: outcome.message,
  });
});

it('preserves ordinary ProblemDetail errors from confirmation and downloads', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ detail: 'Acesso negado.' }, { status: 403 })),
  );
  await expect(fleetImportApi.confirm(file, 'token')).rejects.toMatchObject({
    status: 403,
    message: 'Acesso negado.',
  });
  await expect(fleetImportApi.template()).rejects.toMatchObject({ status: 403 });
});

it('rejects incompatible preview responses before enabling confirmation', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ canImport: true })),
  );
  await expect(fleetImportApi.validate(file)).rejects.toBeInstanceOf(ApiError);
});

it('clears the shared session when a protected import endpoint rejects its JWT', async () => {
  authToken.set('expired-token');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({}, { status: 401 })),
  );
  await expect(fleetImportApi.history()).rejects.toMatchObject({ status: 401 });
  expect(authToken.get()).toBeNull();
});
// @vitest-environment node
// Native File/FormData/Request exercise the multipart bytes in one runtime.
vi.hoisted(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
  });
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), { location: { origin: 'http://localhost:3000' } }),
  );
});
