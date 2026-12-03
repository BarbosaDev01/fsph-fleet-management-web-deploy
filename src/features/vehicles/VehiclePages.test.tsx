import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { AppProviders } from '@/app/providers/AppProviders';
import { queryClient } from '@/app/providers/queryClient';
import { authToken } from '@/shared/api/auth-token';
import { permissions } from '@/shared/api/types';
import { ModuleAccess } from '@/features/auth/ModuleAccess';
import { VehicleFormPage } from './VehicleFormPage';
import { VehicleDetailPage } from './VehicleDetailPage';
import { VehicleRegistryPage } from './VehicleRegistryPage';
import type { VehicleRecord } from './registration-validation';

vi.mock('@/shared/config/env', () => ({ env: { apiBaseUrl: '/api', isStaging: true } }));
vi.setConfig({ testTimeout: 30_000 });
const base = `${window.location.origin}/api/v1`;
const original: VehicleRecord = {
  id: 'v1',
  sectorId: 's1',
  sectorName: 'Superintendência SVO',
  plate: 'ABC1D23',
  model: 'Van',
  capacity: 8,
  usageType: 'Coleta',
  currentOdometerKm: 1200,
  active: true,
  inMaintenance: false,
  available: true,
  createdAt: '2026-12-03T10:00:00Z',
  updatedAt: '2026-12-03T10:00:00Z',
};
let vehicle = { ...original };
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
  http.get(`${base}/sectors`, () =>
    HttpResponse.json([{ id: 's1', name: 'Superintendência SVO' }]),
  ),
  http.get(`${base}/vehicles`, () => HttpResponse.json([vehicle])),
  http.get(`${base}/vehicles/v1`, () => HttpResponse.json(vehicle)),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  granted = [...permissions];
  vehicle = { ...original };
  authToken.set('vehicle-test-token');
});
afterEach(() => {
  server.resetHandlers();
  queryClient.clear();
});
afterAll(() => server.close());
function mount(path: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/veiculos',
        element: (
          <ModuleAccess>
            <VehicleRegistryPage />
          </ModuleAccess>
        ),
      },
      {
        path: '/veiculos/novo',
        element: (
          <ModuleAccess>
            <VehicleFormPage />
          </ModuleAccess>
        ),
      },
      {
        path: '/veiculos/:id/editar',
        element: (
          <ModuleAccess>
            <VehicleFormPage />
          </ModuleAccess>
        ),
      },
      {
        path: '/veiculos/:id',
        element: (
          <ModuleAccess>
            <VehicleDetailPage />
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
async function fillVehicle() {
  await screen.findByRole('form', { name: 'Cadastro de veículo' });
  for (const [label, value] of Object.entries({
    Placa: ' abc-1d23 ',
    Modelo: ' Van de coleta ',
    Capacidade: '8',
    'Tipo de uso': ' Coleta ',
    'Quilometragem atual (km)': '1200',
  }))
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it('cadastra com os campos normalizados, consulta o salvo e exibe na lista real', async () => {
  const created = vi.fn();
  server.use(
    http.post(`${base}/vehicles`, async ({ request }) => {
      const body = await request.json();
      created(body);
      vehicle = { ...vehicle, ...(body as object) };
      return HttpResponse.json(vehicle, { status: 201 });
    }),
  );
  const router = mount('/veiculos/novo');
  await fillVehicle();
  await userEvent.click(
    screen.getByRole('combobox', { name: 'Setor ou superintendência responsável' }),
  );
  await userEvent.click(await screen.findByRole('option', { name: 'Superintendência SVO' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cadastrar veículo' }));
  await waitFor(() =>
    expect(created).toHaveBeenCalledWith({
      plate: 'ABC1D23',
      model: 'Van de coleta',
      capacity: 8,
      usageType: 'Coleta',
      currentOdometerKm: 1200,
      sectorId: 's1',
    }),
  );
  await waitFor(() => expect(router.state.location.pathname).toBe('/veiculos/v1'));
  expect(await screen.findByText('Veículo cadastrado com sucesso.')).toBeVisible();
  expect(await screen.findByText('Disponibilidade operacional: Disponível')).toBeVisible();
  await userEvent.click(screen.getByRole('link', { name: 'Voltar aos veículos' }));
  expect(await screen.findByRole('cell', { name: 'Van de coleta' })).toBeVisible();
  expect(screen.queryByLabelText(/Motorista/)).not.toBeInTheDocument();
});

it('mostra campos inválidos sem enviar o cadastro', async () => {
  const create = vi.fn(() => HttpResponse.json(vehicle, { status: 201 }));
  server.use(http.post(`${base}/vehicles`, create));
  mount('/veiculos/novo');
  await screen.findByRole('form', { name: 'Cadastro de veículo' });
  await userEvent.click(screen.getByRole('button', { name: 'Cadastrar veículo' }));
  expect(await screen.findByText('Informe a placa.')).toBeVisible();
  expect(screen.getByText('Informe o modelo.')).toBeVisible();
  expect(screen.getByText('Informe o tipo de uso.')).toBeVisible();
  expect(create).not.toHaveBeenCalled();
});

it('mantém os dados quando a API recusa placa duplicada e destaca o campo', async () => {
  server.use(
    http.post(`${base}/vehicles`, () =>
      HttpResponse.json(
        {
          detail: 'Placa já cadastrada.',
          violations: [{ field: 'plate', message: 'Esta placa já existe.' }],
        },
        { status: 409 },
      ),
    ),
  );
  const router = mount('/veiculos/novo');
  await fillVehicle();
  await userEvent.click(screen.getByRole('button', { name: 'Cadastrar veículo' }));
  expect(await screen.findByText('Placa já cadastrada.')).toBeVisible();
  expect(screen.getByLabelText('Placa')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('Modelo')).toHaveValue(' Van de coleta ');
  expect(router.state.location.pathname).toBe('/veiculos/novo');
});

it('preserva setor existente ao editar sem permissão de consulta', async () => {
  granted = ['VEHICLES_READ', 'VEHICLES_WRITE'];
  const updated = vi.fn();
  server.use(
    http.put(`${base}/vehicles/v1`, async ({ request }) => {
      const body = await request.json();
      updated(body);
      vehicle = { ...vehicle, ...(body as object) };
      return HttpResponse.json(vehicle);
    }),
  );
  mount('/veiculos/v1/editar');
  const model = await screen.findByLabelText('Modelo');
  fireEvent.change(model, { target: { value: 'Modelo atualizado' } });
  await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
  await waitFor(() =>
    expect(updated).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'Modelo atualizado', sectorId: 's1' }),
    ),
  );
  expect(await screen.findByText('Veículo atualizado com sucesso.')).toBeVisible();
  expect(screen.getByText('Setor: Superintendência SVO')).toBeVisible();
});

it('explica erro de setor sem bloquear cadastro opcional e envia setor nulo', async () => {
  const created = vi.fn();
  server.use(
    http.get(`${base}/sectors`, () =>
      HttpResponse.json({ detail: 'Consulta de setores indisponível.' }, { status: 503 }),
    ),
    http.post(`${base}/vehicles`, async ({ request }) => {
      created(await request.json());
      return HttpResponse.json(vehicle, { status: 201 });
    }),
  );
  mount('/veiculos/novo');
  await fillVehicle();
  expect(await screen.findByText('Consulta de setores indisponível.')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Cadastrar veículo' }));
  await waitFor(() =>
    expect(created).toHaveBeenCalledWith(expect.objectContaining({ sectorId: null })),
  );
});

it('distingue manutenção da disponibilidade e preserva o registro quando a desativação é recusada', async () => {
  vehicle = { ...vehicle, inMaintenance: true, available: false };
  server.use(
    http.delete(`${base}/vehicles/v1`, () =>
      HttpResponse.json({ detail: 'O veículo está em manutenção.' }, { status: 409 }),
    ),
  );
  mount('/veiculos');
  const row = (await screen.findByRole('cell', { name: 'ABC1D23' })).closest('tr')!;
  expect(within(row).getByText('Em manutenção')).toBeVisible();
  expect(within(row).getByText('Indisponível')).toBeVisible();
  await userEvent.click(within(row).getByRole('button', { name: 'Desativar' }));
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Salvar' }));
  expect(await screen.findByText('O veículo está em manutenção.')).toBeVisible();
  expect(screen.getByRole('dialog')).toBeVisible();
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }),
  );
  expect(within(row).getByText('Em manutenção')).toBeVisible();
  expect(screen.queryByText('Operação concluída.')).not.toBeInTheDocument();
});

it('desativa veículo ativo fora de manutenção sem remover a linha', async () => {
  const deactivate = vi.fn();
  server.use(
    http.delete(`${base}/vehicles/v1`, () => {
      deactivate();
      vehicle = { ...vehicle, active: false };
      return new HttpResponse(null, { status: 204 });
    }),
  );
  mount('/veiculos');
  const row = (await screen.findByRole('cell', { name: 'ABC1D23' })).closest('tr')!;
  expect(within(row).getByText('Ativo')).toBeVisible();
  await userEvent.click(within(row).getByRole('button', { name: 'Desativar' }));
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(deactivate).toHaveBeenCalledOnce());
  expect(await screen.findByText('Inativo')).toBeVisible();
  expect(screen.getByRole('cell', { name: 'ABC1D23' })).toBeVisible();
});

it('restringe escrita e acesso direto à edição de veículo por conta somente leitura', async () => {
  granted = ['VEHICLES_READ'];
  mount('/veiculos/v1/editar');
  expect(await screen.findByText(/Acesso restrito/)).toBeVisible();
  expect(screen.queryByRole('form', { name: 'Edição de veículo' })).not.toBeInTheDocument();
});

it('mantém veículo inativo disponível para consulta e bloqueia edição direta', async () => {
  vehicle = { ...vehicle, active: false, available: false };
  mount('/veiculos/v1/editar');
  expect(
    await screen.findByText('Este veículo está inativo e não pode ser editado.'),
  ).toBeVisible();
  expect(screen.getByRole('link', { name: 'Consultar veículo' })).toHaveAttribute(
    'href',
    '/veiculos/v1',
  );
  expect(screen.queryByRole('form', { name: 'Edição de veículo' })).not.toBeInTheDocument();
});
