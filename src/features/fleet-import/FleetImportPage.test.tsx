import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { queryClient } from '@/app/providers/queryClient';
import { routes } from '@/app/router';
import { authToken } from '@/shared/api/auth-token';
import type { Permission } from '@/shared/api/types';
import { fleetImportApi } from './api';

const counts = { vehicleCount: 1, driverCount: 0, supplierCount: 0, linkCount: 0 };
const issue = {
  sheet: 'Veiculos',
  row: 2,
  field: 'placa',
  value: 'XXX',
  severity: 'ERRO',
  error: 'Placa inválida.',
  correction: 'Informe uma placa válida.',
};
const preview = {
  ...counts,
  validationToken: 'review-token',
  canImport: true,
  errorCount: 0,
  issues: [],
  rows: { Veiculos: [{ _linha: '2', placa: 'ABC1D23', modelo: 'Spin' }] },
};
const outcome = {
  ...counts,
  imported: true,
  message: 'Importação concluída.',
  importId: 'import-1',
  actorUserId: 'admin-id',
  importedAt: '2026-12-02T13:30:00Z',
  issues: [],
};

type Handler = (request: Request) => Promise<Response> | Response;
function mount(api: Handler, role = 'ADMIN', permissions: Permission[] = []) {
  queryClient.clear();
  const calls: Request[] = [];
  vi.stubGlobal('fetch', async (request: Request) => {
    if (new URL(request.url).pathname === '/api/v1/auth/me')
      return Response.json({
        id: 'admin-id',
        name: 'Maria',
        email: 'maria@example.test',
        role,
        sectorId: null,
        permissions,
      });
    calls.push(request.clone());
    return api(request);
  });
  authToken.set('existing-token');
  render(
    <AppProviders>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/importacao'] })} />
    </AppProviders>,
  );
  return { user: userEvent.setup(), calls };
}

const path = (request: Request) => new URL(request.url).pathname;
async function upload(user: ReturnType<typeof userEvent.setup>, name = 'frota.xlsx') {
  await user.upload(
    await screen.findByLabelText('Planilha de importação'),
    new File(['workbook'], name, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  queryClient.clear();
});

it('blocks non-administrators on the direct route without requesting import data', async () => {
  const { calls } = mount(() => Response.json([]), 'GESTOR_FROTA', ['VEHICLES_READ']);
  expect(await screen.findByText(/Acesso restrito/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Validar planilha' })).not.toBeInTheDocument();
  expect(calls).toHaveLength(0);
});

it('uses the existing login, reviews before saving and refreshes history and fleet caches', async () => {
  const confirm = vi.spyOn(fleetImportApi, 'confirm');
  let imported = false;
  const { user, calls } = mount((request) => {
    expect(request.headers.get('Authorization')).toBe('Bearer existing-token');
    if (path(request).endsWith('/validate')) return Response.json(preview);
    if (path(request).endsWith('/confirm')) {
      imported = true;
      return Response.json(outcome);
    }
    return Response.json(
      imported ? [{ id: outcome.importId, fileSha256: 'file-hash', ...outcome }] : [],
    );
  });
  queryClient.setQueryData(['registry', 'vehicles'], []);
  await upload(user);
  expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Conferir e importar' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Validar planilha' }));
  expect(await screen.findByText('ABC1D23')).toBeInTheDocument();
  expect(calls.filter((request) => path(request).endsWith('/confirm'))).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Conferir e importar' }));
  const dialog = screen.getByRole('dialog', { name: 'Confirmar importação' });
  expect(dialog).toHaveTextContent('1 veículo(s) e 0 motorista(s)');
  await user.click(within(dialog).getByRole('button', { name: 'Confirmar importação' }));
  expect(await screen.findByText('Importação concluída.')).toBeInTheDocument();
  expect(await screen.findByText('import-1', { selector: 'td' })).toBeInTheDocument();
  expect(queryClient.getQueryState(['registry', 'vehicles'])?.isInvalidated).toBe(true);
  expect(authToken.get()).toBe('existing-token');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('button', { name: 'Validar planilha' })).toBeDisabled();
  const confirmation = calls.find((request) => path(request).endsWith('/confirm'))!;
  const body = await confirmation.text();
  expect(body).toContain('name="validationToken"\r\n\r\nreview-token');
  expect(body).toContain('name="file"');
  expect(confirm).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'frota.xlsx', size: 8 }),
    'review-token',
  );
});

it('shows blocking validation issues and keeps confirmation disabled', async () => {
  const { user, calls } = mount((request) =>
    Response.json(
      path(request).endsWith('/validate')
        ? { ...preview, canImport: false, validationToken: null, errorCount: 1, issues: [issue] }
        : [],
    ),
  );
  await upload(user);
  await user.click(screen.getByRole('button', { name: 'Validar planilha' }));
  expect(await screen.findByText('Placa inválida.')).toBeInTheDocument();
  expect(screen.getByText('Informe uma placa válida.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Conferir e importar' })).toBeDisabled();
  expect(calls.some((request) => path(request).endsWith('/confirm'))).toBe(false);
});

it('discards the previous validation when another workbook is selected', async () => {
  const { user } = mount((request) =>
    Response.json(path(request).endsWith('/validate') ? preview : []),
  );
  await upload(user);
  await user.click(screen.getByRole('button', { name: 'Validar planilha' }));
  await screen.findByText('ABC1D23');
  await upload(user, 'outra-planilha.xlsx');
  expect(screen.queryByText('ABC1D23')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Conferir e importar' })).not.toBeInTheDocument();
});

it('shows a rejected confirmation and requires a fresh validation', async () => {
  const { user } = mount((request) => {
    if (path(request).endsWith('/validate')) return Response.json(preview);
    if (path(request).endsWith('/confirm'))
      return Response.json(
        {
          ...outcome,
          imported: false,
          importId: null,
          importedAt: null,
          message: 'Validação expirada.',
          issues: [issue],
        },
        { status: 409 },
      );
    return Response.json([]);
  });
  await upload(user);
  await user.click(screen.getByRole('button', { name: 'Validar planilha' }));
  await user.click(await screen.findByRole('button', { name: 'Conferir e importar' }));
  await user.click(screen.getByRole('button', { name: 'Confirmar importação' }));
  expect(await screen.findByText(/Validação expirada/)).toBeInTheDocument();
  expect(screen.getByText('Placa inválida.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Conferir e importar' })).not.toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Validar planilha' })).toBeEnabled(),
  );
});
