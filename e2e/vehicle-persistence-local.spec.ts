import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

test.skip(
  !process.env.FLEET_VEHICLES_STATE,
  'Execute pelo runner isolado scripts/test-vehicles-local.ps1.',
);
const api = process.env.FLEET_VEHICLES_API ?? 'http://127.0.0.1:8081';
if (new URL(api).hostname !== '127.0.0.1')
  throw new Error('Somente banco/API local isolados são permitidos.');
const statePath = process.env.FLEET_VEHICLES_STATE ?? '';
type SavedVehicle = {
  id: string;
  plate: string;
  model: string;
  sectorId: string;
  documentId: string;
  documentNumber: string;
};
async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin.test@exemplo.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha-de-teste');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL('/');
}
async function headers(request: APIRequestContext) {
  const response = await request.post(`${api}/api/v1/auth/login`, {
    data: { email: 'admin.test@exemplo.com', password: 'senha-de-teste' },
  });
  expect(response.status(), await response.text()).toBe(200);
  return { Authorization: `Bearer ${(await response.json()).accessToken as string}` };
}
async function fillVehicle(page: Page, plate: string, model: string) {
  for (const [label, value] of Object.entries({
    Placa: plate,
    Modelo: model,
    Capacidade: '8',
    'Tipo de uso': 'Coleta',
    'Quilometragem atual (km)': '1234',
  }))
    await page.getByLabel(label, { exact: true }).fill(value);
}

test('cadastro completo pelo front-end persiste dados, valida duplicidade e libera alocacao', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const authorization = await headers(request);
  const sectorsResponse = await request.get(`${api}/api/v1/sectors`, { headers: authorization });
  expect(sectorsResponse.status()).toBe(200);
  const sector = (await sectorsResponse.json())[0] as { id: string; name: string };
  const suffix = Date.now();
  const plate = `V${suffix.toString(36).toUpperCase().slice(-6)}`;
  const model = `Van Aceite ${suffix}`;
  await login(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/veiculos/novo');
  await page.getByRole('button', { name: 'Cadastrar veículo', exact: true }).click();
  await expect(page.getByText('Informe a placa.', { exact: true })).toBeVisible();
  await expect(page.getByText('Informe o modelo.', { exact: true })).toBeVisible();
  await fillVehicle(page, `${plate.slice(0, 3)}-${plate.slice(3)}`.toLowerCase(), model);
  await page
    .getByRole('combobox', { name: 'Setor ou superintendência responsável', exact: true })
    .click();
  await page.getByRole('option', { name: sector.name, exact: true }).click();
  await page.screenshot({
    path: join(dirname(statePath), 'vehicle-form-desktop.png'),
    fullPage: true,
  });
  const registration = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/vehicles' &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Cadastrar veículo', exact: true }).click();
  const saved = await registration;
  expect(saved.status(), await saved.text()).toBe(201);
  const vehicle = await saved.json();
  expect(vehicle).toMatchObject({
    plate,
    model,
    capacity: 8,
    usageType: 'Coleta',
    currentOdometerKm: 1234,
    sectorId: sector.id,
    active: true,
    inMaintenance: false,
    available: true,
  });
  await expect(page).toHaveURL(`/veiculos/${vehicle.id}`);
  await expect(page.getByText('Veículo cadastrado com sucesso.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: `${plate} · ${model}`, exact: true }),
  ).toBeVisible();
  await expect(page.getByText(`Setor: ${sector.name}`, { exact: true })).toBeVisible();
  await expect(
    page.getByText('Disponibilidade operacional: Disponível', { exact: true }),
  ).toBeVisible();
  const available = await request.get(`${api}/api/v1/vehicles/available`, {
    headers: authorization,
  });
  expect(available.status()).toBe(200);
  expect((await available.json()).some((row: { id: string }) => row.id === vehicle.id)).toBe(true);
  await page.getByRole('link', { name: 'Editar veículo', exact: true }).click();
  await page.getByLabel('Modelo', { exact: true }).fill(`${model} atualizada`);
  await page.getByLabel('Quilometragem atual (km)', { exact: true }).fill('1200');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(
    page.getByText('A quilometragem não pode ser menor que 1.234 km.', { exact: true }),
  ).toBeVisible();
  await page.getByLabel('Quilometragem atual (km)', { exact: true }).fill('1250');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page).toHaveURL(`/veiculos/${vehicle.id}`);
  await expect(page.getByText('Veículo atualizado com sucesso.', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos veículos', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: plate })).toContainText(
    `${model} atualizada`,
  );
  await page.reload();
  await expect(page.getByRole('row').filter({ hasText: plate })).toContainText('Disponível');
  await page.goto('/veiculos/novo');
  await fillVehicle(page, plate.toLowerCase(), 'Placa duplicada');
  const duplicateResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/vehicles' &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Cadastrar veículo', exact: true }).click();
  expect((await duplicateResponse).status()).toBe(409);
  await expect(page.getByLabel('Placa', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Modelo', { exact: true })).toHaveValue('Placa duplicada');
  const documentNumber = `DOC-${suffix}`;
  const document = await request.post(`${api}/api/v1/vehicles/${vehicle.id}/documents`, {
    headers: authorization,
    data: { type: 'LICENSING', documentNumber, issuedOn: '2026-01-01', expiresOn: '2030-12-31' },
  });
  expect(document.status(), await document.text()).toBe(201);
  const documentId = (await document.json()).id as string;
  await page.goto(`/veiculos/${vehicle.id}`);
  await expect(
    page.getByRole('heading', { name: `${plate} · ${model} atualizada`, exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: join(dirname(statePath), 'vehicle-detail-desktop.png'),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: join(dirname(statePath), 'vehicle-detail-mobile.png'),
    fullPage: true,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.goto('/veiculos');
  await expect(page.getByRole('row').filter({ hasText: plate })).toBeVisible();
  await page.screenshot({
    path: join(dirname(statePath), 'vehicle-list-mobile.png'),
    fullPage: true,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(errors).toEqual([]);
  writeFileSync(
    statePath,
    JSON.stringify(
      {
        id: vehicle.id,
        plate,
        model: `${model} atualizada`,
        sectorId: sector.id,
        documentId,
        documentNumber,
      } satisfies SavedVehicle,
      null,
      2,
    ),
  );
});

test('reinicio da aplicacao preserva cadastro e documentos e permite desativacao', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const state = JSON.parse(readFileSync(statePath, 'utf8')) as SavedVehicle;
  const authorization = await headers(request);
  const persisted = await request.get(`${api}/api/v1/vehicles/${state.id}`, {
    headers: authorization,
  });
  expect(persisted.status()).toBe(200);
  expect(await persisted.json()).toMatchObject({
    plate: state.plate,
    model: state.model,
    sectorId: state.sectorId,
    currentOdometerKm: 1250,
    active: true,
    available: true,
  });
  await login(page);
  await page.goto('/veiculos');
  const row = page.getByRole('row').filter({ hasText: state.plate });
  await expect(row).toContainText(state.model);
  await row.getByRole('button', { name: 'Desativar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `Desativar o veículo ${state.plate}?` });
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('row').filter({ hasText: state.plate }).getByText('Inativo', { exact: true }),
  ).toBeVisible();
  expect(
    (await request.get(`${api}/api/v1/vehicles/available`, { headers: authorization })).status(),
  ).toBe(200);
  const available = await (
    await request.get(`${api}/api/v1/vehicles/available`, { headers: authorization })
  ).json();
  expect(available.some((vehicle: { id: string }) => vehicle.id === state.id)).toBe(false);
  const inactive = await request.get(`${api}/api/v1/vehicles/${state.id}`, {
    headers: authorization,
  });
  expect(await inactive.json()).toMatchObject({ active: false, available: false });
  const documents = await request.get(`${api}/api/v1/vehicles/${state.id}/documents`, {
    headers: authorization,
  });
  expect(documents.status()).toBe(200);
  expect(await documents.json()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: state.documentId, documentNumber: state.documentNumber }),
    ]),
  );
  await page.goto(`/veiculos/${state.id}/editar`);
  await expect(
    page.getByText('Este veículo está inativo e não pode ser editado.', { exact: true }),
  ).toBeVisible();
});
