// @vitest-environment node
import { authToken } from '@/shared/api/auth-token';
import { driverProfilesApi } from './api';

// Keep File, FormData and Request in one native runtime when verifying multipart bytes.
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
afterAll(() => vi.unstubAllGlobals());
const profile = {
  name: 'Ana Motorista',
  email: 'ana@example.test',
  password: 'SenhaInicial!2026',
  sectorId: 's1',
  cpf: '11144477735',
  phone: null,
  employeeNumber: null,
  licenseNumber: 'CNH-001',
  licenseCategory: 'B',
  licenseExpiresAt: '2099-12-31',
};
it('envia perfil e documentos em um único multipart com sessão e nomes originais', async () => {
  authToken.set('private-token');
  const fetch = vi.fn(async (request: Request) => {
    expect(new URL(request.url).pathname).toBe('/api/v1/drivers/registration');
    expect(request.headers.get('Authorization')).toBe('Bearer private-token');
    expect(request.headers.get('Content-Type')).toContain('multipart/form-data; boundary=');
    const form = await request.formData();
    expect(JSON.parse(await (form.get('profile') as File).text())).toEqual(profile);
    expect(form.getAll('documentTypes')).toEqual(['CNH', 'IDENTIDADE']);
    const files = form.getAll('documents') as File[];
    expect(files.map((file) => file.name)).toEqual(['cnh.pdf', 'identidade.png']);
    expect(await files[0]!.text()).toBe('%PDF-cnh');
    return Response.json({ id: 'd1' }, { status: 201 });
  });
  vi.stubGlobal('fetch', fetch);
  await expect(
    driverProfilesApi.register(profile, [
      { type: 'CNH', file: new File(['%PDF-cnh'], 'cnh.pdf', { type: 'application/pdf' }) },
      { type: 'IDENTIDADE', file: new File(['PNG'], 'identidade.png', { type: 'image/png' }) },
    ]),
  ).resolves.toMatchObject({ id: 'd1' });
  expect(fetch).toHaveBeenCalledOnce();
});
it('atualiza somente o arquivo na rota do documento e preserva o erro de permissão', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      expect(new URL(request.url).pathname).toBe('/api/v1/drivers/d1/documents/doc1');
      expect(request.method).toBe('PUT');
      const form = await request.formData();
      expect([...form.keys()]).toEqual(['file']);
      expect((form.get('file') as File).name).toBe('cnh-nova.pdf');
      return Response.json({ detail: 'Documento restrito.' }, { status: 403 });
    }),
  );
  await expect(
    driverProfilesApi.replace(
      'd1',
      'doc1',
      new File(['%PDF-new'], 'cnh-nova.pdf', { type: 'application/pdf' }),
    ),
  ).rejects.toMatchObject({ status: 403, message: 'Documento restrito.' });
});
