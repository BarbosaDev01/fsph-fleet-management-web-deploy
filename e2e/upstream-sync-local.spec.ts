import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

// Only synthetic fixtures and credentials created for the isolated PostgreSQL/API.
// No request interception: the browser exercises the shared client and real JWT.
const directory = fileURLToPath(new URL('../.deploy-validation/upstream-sync/', import.meta.url));
type LocalRuntime = {
  apiUrl: string;
  email: string;
  password: string;
  workbookPath: string;
  invalidWorkbook: string;
  vehiclePlate: string;
  driverEmail: string;
};
const runtime: LocalRuntime | null =
  process.env.FSPH_UPSTREAM_SYNC_LOCAL === 'true'
    ? (JSON.parse(readFileSync(resolve(directory, 'local-runtime.json'), 'utf8')) as LocalRuntime)
    : null;

test('importação real, persistência, idempotência e acesso por perfil', async ({
  page,
  request,
}) => {
  test.skip(!runtime, 'Exige configuração explícita com API e PostgreSQL locais isolados.');
  if (!runtime) return;
  const scriptErrors: string[] = [];
  page.on('pageerror', (error) => scriptErrors.push(error.message));
  await page.goto('/importacao');
  await page.getByLabel('E-mail', { exact: true }).fill(runtime.email);
  await page.getByLabel('Senha', { exact: true }).fill(runtime.password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Importação da frota', exact: true }),
  ).toBeVisible();
  const sessionToken = await page.evaluate(() =>
    sessionStorage.getItem('fsph-fleet-management.access-token'),
  );
  expect(sessionToken).toBeTruthy();

  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar modelo .xlsx', exact: true }).click();
  const model = await downloadEvent;
  expect(model.suggestedFilename()).toBe('modelo-importacao-frota.xlsx');
  const modelPath = resolve(directory, 'browser-model.xlsx');
  await model.saveAs(modelPath);
  expect(readFileSync(modelPath).subarray(0, 2).toString()).toBe('PK');

  await page
    .getByLabel('Planilha de importação', { exact: true })
    .setInputFiles(runtime.invalidWorkbook);
  const invalidEvent = page.waitForResponse((response) =>
    response.url().endsWith('/fleet-imports/validate'),
  );
  await page.getByRole('button', { name: 'Validar planilha', exact: true }).click();
  expect((await (await invalidEvent).json()).canImport).toBe(false);
  await expect(
    page.getByRole('button', { name: 'Conferir e importar', exact: true }),
  ).toBeDisabled();
  const reportEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar relatório de validação', exact: true }).click();
  const reportPath = resolve(directory, 'browser-invalid-report.xlsx');
  await (await reportEvent).saveAs(reportPath);
  expect(readFileSync(reportPath).subarray(0, 2).toString()).toBe('PK');

  await page
    .getByLabel('Planilha de importação', { exact: true })
    .setInputFiles(runtime.workbookPath);
  const validationEvent = page.waitForResponse((response) =>
    response.url().endsWith('/fleet-imports/validate'),
  );
  await page.getByRole('button', { name: 'Validar planilha', exact: true }).click();
  const validation = await validationEvent;
  expect(validation.status()).toBe(200);
  const preview = await validation.json();
  expect(preview.canImport).toBe(true);
  expect(preview.vehicleCount).toBe(1);
  expect(preview.driverCount).toBe(1);
  await expect(
    page.getByText('Planilha validada. Confira os dados antes de confirmar a importação.'),
  ).toBeVisible();

  mkdirSync(resolve(directory, 'screenshots'), { recursive: true });
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: resolve(directory, `screenshots/import-${width}.png`),
      fullPage: true,
    });
  }

  await page.getByRole('button', { name: 'Conferir e importar', exact: true }).click();
  const confirmationEvent = page.waitForResponse((response) =>
    response.url().endsWith('/fleet-imports/confirm'),
  );
  await page.getByRole('button', { name: 'Confirmar importação', exact: true }).click();
  const confirmed = await confirmationEvent;
  expect(confirmed.status()).toBe(200);
  const outcome = await confirmed.json();
  expect(outcome.imported).toBe(true);
  await expect(page.getByText('Carga importada.', { exact: false })).toBeVisible();
  await expect(page.getByRole('table').getByText(outcome.importId, { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => sessionStorage.getItem('fsph-fleet-management.access-token')),
  ).toBe(sessionToken);

  const headers = { Authorization: `Bearer ${sessionToken}` };
  for (const [resource, predicate] of [
    ['vehicles', (row: Record<string, unknown>) => row.plate === runtime.vehiclePlate],
    ['drivers', (row: Record<string, unknown>) => row.email === runtime.driverEmail],
  ] as const) {
    const response = await request.get(`${runtime.apiUrl}/api/v1/${resource}`, { headers });
    expect(response.status()).toBe(200);
    expect((await response.json()).filter(predicate)).toHaveLength(1);
  }

  const replay = await request.post(`${runtime.apiUrl}/api/v1/fleet-imports/confirm`, {
    headers,
    multipart: {
      file: {
        name: 'synthetic-fleet.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer: readFileSync(runtime.workbookPath),
      },
      validationToken: preview.validationToken,
    },
  });
  expect(replay.status()).toBe(409);
  expect((await replay.json()).imported).toBe(false);
  const history = await request.get(`${runtime.apiUrl}/api/v1/fleet-imports`, { headers });
  expect(
    (await history.json()).filter((row: { id: string }) => row.id === outcome.importId),
  ).toHaveLength(1);

  const driverLogin = await request.post(`${runtime.apiUrl}/api/v1/auth/login`, {
    data: { email: runtime.driverEmail, password: runtime.password },
  });
  expect(driverLogin.status()).toBe(200);
  const driverToken = (await driverLogin.json()).accessToken;
  const driverVehicles = await request.get(`${runtime.apiUrl}/api/v1/vehicles/me`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  expect(driverVehicles.status()).toBe(200);
  expect(await driverVehicles.json()).toEqual([]);
  const denied = await request.get(`${runtime.apiUrl}/api/v1/fleet-imports`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  expect(denied.status()).toBe(403);
  expect((await request.get(`${runtime.apiUrl}/api/v1/fleet-imports`)).status()).toBe(401);

  // Existing modules remain readable against the same real API/schema.
  for (const endpoint of [
    'fuelings',
    'fuel-stations',
    'vehicles',
    'drivers',
    'routes',
    'svo/orders',
  ]) {
    expect((await request.get(`${runtime.apiUrl}/api/v1/${endpoint}`, { headers })).status()).toBe(
      200,
    );
  }
  await page.reload();
  await expect(page.getByRole('table').getByText(outcome.importId, { exact: true })).toBeVisible();
  expect(scriptErrors).toEqual([]);

  await page.evaluate((token: string) => {
    sessionStorage.setItem('fsph-fleet-management.access-token', token);
  }, driverToken);
  await page.reload();
  await expect(
    page.getByText('Acesso restrito. Sua conta não tem permissão para consultar este módulo.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Validar planilha', exact: true })).toHaveCount(0);
});
