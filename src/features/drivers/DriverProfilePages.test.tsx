import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { AppProviders } from '@/app/providers/AppProviders';
import { queryClient } from '@/app/providers/queryClient';
import { authToken } from '@/shared/api/auth-token';
import { permissions } from '@/shared/api/types';
import { driverProfilesApi, type DriverDocument, type DriverProfile } from './api';
import { ApiError } from '@/shared/api/result';
import { ModuleAccess } from '@/features/auth/ModuleAccess';
import { DriverFormPage } from './DriverFormPage';
import { DriverProfilePage } from './DriverProfilePage';
import { DriverRegistryPage } from './DriverRegistryPage';

vi.mock('@/shared/config/env', () => ({ env: { apiBaseUrl: '/api', isStaging: true } }));
vi.setConfig({ testTimeout: 30_000 });
const base = `${window.location.origin}/api/v1`;
const original: DriverProfile = {
  id: 'd1',
  userId: 'u-driver',
  name: 'Ana Motorista',
  email: 'ana@example.test',
  sectorId: 's1',
  sectorName: 'Administrativo',
  cpf: '11144477735',
  phone: '79999991234',
  employeeNumber: 'FSPH-42',
  active: true,
  userActive: true,
  createdAt: '2026-12-03T10:00:00Z',
  currentLicense: {
    id: 'l1',
    driverId: 'd1',
    licenseNumber: 'CNH-001',
    category: 'B',
    issuedOn: null,
    expiresOn: '2020-01-01',
    status: 'ACTIVE',
    expired: true,
    expiringWithin30Days: false,
    createdAt: '2026-12-03T10:00:00Z',
  },
};
const document: DriverDocument = {
  id: 'doc1',
  type: 'CNH',
  filename: 'cnh.pdf',
  contentType: 'application/pdf',
  size: 42,
  revision: 1,
  status: 'ACTIVE',
  createdAt: '2026-12-03T10:00:00Z',
};
let driver = { ...original };
let granted = [...permissions];
const server = setupServer(
  http.get(`${base}/auth/me`, () =>
    HttpResponse.json({
      id: 'admin',
      role: 'ADMIN',
      name: 'Administrador',
      email: 'admin@example.test',
      permissions: granted,
    }),
  ),
  http.get(`${base}/sectors`, () => HttpResponse.json([{ id: 's1', name: 'Administrativo' }])),
  http.get(`${base}/drivers`, () => HttpResponse.json([driver])),
  http.get(`${base}/drivers/d1`, () => HttpResponse.json(driver)),
  http.get(`${base}/drivers/d1/documents`, () => HttpResponse.json([document])),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  granted = [...permissions];
  driver = { ...original };
  authToken.set('driver-test-token');
});
afterEach(() => {
  vi.restoreAllMocks();
  server.resetHandlers();
  queryClient.clear();
});
afterAll(() => server.close());
function mount(path: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/motoristas',
        element: (
          <ModuleAccess>
            <DriverRegistryPage />
          </ModuleAccess>
        ),
      },
      {
        path: '/motoristas/novo',
        element: (
          <ModuleAccess>
            <DriverFormPage />
          </ModuleAccess>
        ),
      },
      {
        path: '/motoristas/:id/editar',
        element: (
          <ModuleAccess>
            <DriverFormPage />
          </ModuleAccess>
        ),
      },
      {
        path: '/motoristas/:id',
        element: (
          <ModuleAccess>
            <DriverProfilePage />
          </ModuleAccess>
        ),
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}
async function fillProfile() {
  for (const [label, value] of Object.entries({
    'Nome completo': 'Ana Motorista',
    CPF: '111.444.777-35',
    Telefone: '(79) 99999-1234',
    Matrícula: 'FSPH-42',
    'E-mail': 'ana@example.test',
    'Senha inicial': 'SenhaInicial!2026',
    'Número da CNH': 'CNH-001',
    'Validade da CNH': '2099-12-31',
  }))
    fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
  await userEvent.click(screen.getByRole('combobox', { name: /^Setor/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'Administrativo' }));
  await userEvent.click(screen.getByRole('combobox', { name: /^Categoria da CNH/ }));
  await userEvent.click(screen.getByRole('option', { name: 'B' }));
}
it('conclui cadastro com dados normalizados e anexo e consulta o perfil salvo', async () => {
  const created = vi.fn();
  vi.spyOn(driverProfilesApi, 'register').mockImplementation(async (profile, documents) => {
    created({
      profile,
      types: documents.map((item) => item.type),
      files: documents.map((item) => item.file.name),
    });
    return driver;
  });
  const router = mount('/motoristas/novo');
  await screen.findByRole('heading', { name: 'Novo motorista' });
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cadastrar motorista' })).toBeEnabled(),
  );
  await fillProfile();
  await userEvent.upload(
    screen.getByLabelText('Arquivo CNH'),
    new File(['%PDF-1.4 test'], 'cnh.pdf', { type: 'application/pdf' }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Cadastrar motorista' }));
  await waitFor(() =>
    expect(created).toHaveBeenCalledWith({
      profile: {
        name: 'Ana Motorista',
        email: 'ana@example.test',
        password: 'SenhaInicial!2026',
        sectorId: 's1',
        cpf: '11144477735',
        phone: '79999991234',
        employeeNumber: 'FSPH-42',
        licenseNumber: 'CNH-001',
        licenseCategory: 'B',
        licenseExpiresAt: '2099-12-31',
      },
      types: ['CNH'],
      files: ['cnh.pdf'],
    }),
  );
  await waitFor(() => expect(router.state.location.pathname).toBe('/motoristas/d1'));
  expect(await screen.findByText('Motorista cadastrado com sucesso.')).toBeVisible();
  expect(await screen.findByText(/cnh.pdf/)).toBeVisible();
  expect(screen.queryByLabelText(/^Veículo/)).not.toBeInTheDocument();
});
it('mantém dados e anexos após conflito cadastral sem afirmar sucesso', async () => {
  vi.spyOn(driverProfilesApi, 'register').mockRejectedValue(
    new ApiError(409, {
      detail: 'Já existe motorista com esse CPF.',
      violations: [{ field: 'cpf', message: 'CPF já cadastrado.' }],
    }),
  );
  const router = mount('/motoristas/novo');
  await screen.findByRole('heading', { name: 'Novo motorista' });
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cadastrar motorista' })).toBeEnabled(),
  );
  await fillProfile();
  await userEvent.upload(
    screen.getByLabelText('Arquivo CNH'),
    new File(['%PDF-1.4 test'], 'cnh.pdf', { type: 'application/pdf' }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Cadastrar motorista' }));
  expect(await screen.findByText('Já existe motorista com esse CPF.')).toBeVisible();
  expect(screen.getByLabelText(/^Nome completo/)).toHaveValue('Ana Motorista');
  expect(screen.getByText('cnh.pdf')).toBeVisible();
  expect(router.state.location.pathname).toBe('/motoristas/novo');
});
it('edita cadastro legado com CNH vencida sem exigir senha ou emissão inventada', async () => {
  const update = vi.fn();
  server.use(
    http.put(`${base}/drivers/d1`, async ({ request }) => {
      const body = (await request.json()) as { name: string };
      update(body);
      driver = { ...driver, name: body.name };
      return HttpResponse.json(driver);
    }),
  );
  mount('/motoristas/d1/editar');
  const name = await screen.findByLabelText(/^Nome completo/);
  fireEvent.change(name, { target: { value: 'Ana Atualizada' } });
  await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Ana Atualizada',
        licenseNumber: 'CNH-001',
        licenseExpiresAt: '2020-01-01',
      }),
    ),
  );
  expect(update.mock.calls[0]![0]).not.toHaveProperty('password');
  expect(update.mock.calls[0]![0]).not.toHaveProperty('licenseIssuedAt');
  expect(await screen.findByText('Motorista atualizado com sucesso.')).toBeVisible();
});
it('consulta documentos com somente leitura e apresenta bloqueio do servidor no download', async () => {
  granted = ['DRIVERS_READ'];
  server.use(
    http.get(`${base}/drivers/d1/documents/doc1/content`, () =>
      HttpResponse.json({ detail: 'Documento restrito.' }, { status: 403 }),
    ),
  );
  mount('/motoristas/d1');
  await userEvent.click(await screen.findByRole('button', { name: 'Baixar CNH versão 1' }));
  expect(await screen.findByText('Documento restrito.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Atualizar CNH' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Salvar documento' })).not.toBeInTheDocument();
});
it('substitui documento por arquivo validado e recarrega o histórico persistido', async () => {
  const replaced = vi.fn();
  let documents = [document];
  server.use(http.get(`${base}/drivers/d1/documents`, () => HttpResponse.json(documents)));
  vi.spyOn(driverProfilesApi, 'replace').mockImplementation(
    async (_driverId, _documentId, file) => {
      replaced(file.name);
      documents = [
        { ...document, status: 'REPLACED' },
        { ...document, id: 'doc2', revision: 2, filename: 'cnh-nova.pdf' },
      ];
      return documents[1]!;
    },
  );
  mount('/motoristas/d1');
  await userEvent.click(await screen.findByRole('button', { name: 'Atualizar CNH' }));
  const form = screen.getByRole('form', { name: 'Enviar documento do motorista' });
  await userEvent.upload(
    within(form).getByLabelText('Arquivo do documento'),
    new File(['%PDF-1.4 new'], 'cnh-nova.pdf', { type: 'application/pdf' }),
  );
  await userEvent.click(within(form).getByRole('button', { name: 'Salvar documento' }));
  await waitFor(() => expect(replaced).toHaveBeenCalledWith('cnh-nova.pdf'));
  expect(await screen.findByText(/CNH · versão 1 · Substituído/)).toBeVisible();
  expect(await screen.findByText(/CNH · versão 2 · Vigente/)).toBeVisible();
});
it('bloqueia acesso direto à edição sem permissão de escrita', async () => {
  granted = ['DRIVERS_READ'];
  mount('/motoristas/d1/editar');
  expect(await screen.findByText(/Acesso restrito/)).toBeVisible();
  expect(screen.queryByRole('form', { name: 'Edição de motorista' })).not.toBeInTheDocument();
});
it.each(['/motoristas/novo', '/motoristas/d1/editar'])(
  'nega alteração de conta sem USERS_WRITE pela rota %s',
  async (path) => {
    granted = ['DRIVERS_READ', 'DRIVERS_WRITE', 'SECTORS_READ'];
    const register = vi.spyOn(driverProfilesApi, 'register');
    const update = vi.spyOn(driverProfilesApi, 'update');
    mount(path);
    await waitFor(() =>
      expect(queryClient.getQueryData(['session', 'driver-test-token'])).toMatchObject({
        permissions: granted,
      }),
    );
    expect(
      await screen.findByText(
        /cadastro e a edição do perfil de motorista alteram uma conta de acesso e exigem permissão/,
      ),
    ).toBeVisible();
    expect(screen.queryByRole('form', { name: 'Cadastro de motorista' })).not.toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Edição de motorista' })).not.toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  },
);
it('desabilita novo cadastro sem USERS_WRITE e preserva a opção de vincular usuário existente', async () => {
  granted = ['DRIVERS_READ', 'DRIVERS_WRITE', 'SECTORS_READ', 'USERS_READ'];
  mount('/motoristas');
  expect(await screen.findByRole('button', { name: 'Novo motorista' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Vincular usuário existente' })).toBeEnabled();
  expect(
    screen.getByText(
      /cadastro completo e a edição do perfil alteram uma conta de acesso e exigem permissão/,
    ),
  ).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Desativar' })).toBeEnabled();
  expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
});
it('preserva gestão dos documentos sem USERS_WRITE e oculta a edição da conta no detalhe', async () => {
  granted = ['DRIVERS_READ', 'DRIVERS_WRITE'];
  mount('/motoristas/d1');
  expect(await screen.findByRole('button', { name: 'Atualizar CNH' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Salvar documento' })).toBeEnabled();
  expect(screen.queryByRole('link', { name: 'Editar motorista' })).not.toBeInTheDocument();
});
