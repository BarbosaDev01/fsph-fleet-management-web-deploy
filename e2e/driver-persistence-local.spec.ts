import {
  test,
  expect,
  type APIRequestContext,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

test.skip(
  !process.env.FLEET_DRIVERS_STATE,
  'Execute pelo runner isolado scripts/test-drivers-local.ps1.',
);
const api = process.env.FLEET_DRIVERS_API ?? 'http://127.0.0.1:8081';
if (new URL(api).hostname !== '127.0.0.1')
  throw new Error('Somente banco/API local isolados são permitidos.');
const statePath = process.env.FLEET_DRIVERS_STATE ?? '';
const password = 'Cadastro-Teste-2026!';
const pdf = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
);
const updatedPdf = Buffer.from(
  '%PDF-1.4\n% Versao atualizada\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
);

type VisualEvidence = {
  stage: string;
  title: string;
  viewport: { width: number; height: number };
  file: string;
  url: string;
};

async function captureVisualEvidence(
  page: Page,
  testInfo: TestInfo,
  stage: string,
  title: string,
  focus?: Locator,
) {
  const directory = join(dirname(statePath), 'driver-visual-evidence');
  const manifestPath = join(directory, 'manifest.json');
  mkdirSync(directory, { recursive: true });
  const evidence = existsSync(manifestPath)
    ? (JSON.parse(readFileSync(manifestPath, 'utf8')) as VisualEvidence[])
    : [];
  const originalViewport = page.viewportSize();
  try {
    for (const viewport of [
      { width: 1440, height: 1000 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(page.getByRole('main')).toBeVisible();
      if (focus) await focus.scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const file = `${stage}-${viewport.width === 1440 ? 'desktop-1440' : 'mobile-390'}.png`;
      const path = join(directory, file);
      await page.screenshot({ path, fullPage: true, animations: 'disabled', caret: 'hide' });
      await testInfo.attach(`${title} · ${viewport.width}px`, { path, contentType: 'image/png' });
      const previous = evidence.findIndex((item) => item.file === file);
      const item = { stage, title, viewport, file, url: page.url() };
      if (previous >= 0) evidence[previous] = item;
      else evidence.push(item);
    }
    writeFileSync(manifestPath, JSON.stringify(evidence, null, 2));
    await testInfo.attach(`${title} · índice de evidências`, {
      path: manifestPath,
      contentType: 'application/json',
    });
  } finally {
    if (originalViewport) await page.setViewportSize(originalViewport);
  }
}

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin.test@exemplo.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha-de-teste');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL('/');
}
async function token(
  request: APIRequestContext,
  email = 'admin.test@exemplo.com',
  secret = 'senha-de-teste',
) {
  const response = await request.post(`${api}/api/v1/auth/login`, {
    data: { email, password: secret },
  });
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).accessToken as string;
}
function cpf() {
  let value = String(Math.floor(100000000 + Math.random() * 899999999));
  for (let length = 9; length <= 10; length++) {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(value[i]) * (length + 1 - i);
    const digit = (sum * 10) % 11;
    value += String(digit === 10 ? 0 : digit);
  }
  return value;
}

test('cadastro completo pelo front-end com documentos, edicao e acesso privado', async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const headers = { Authorization: `Bearer ${await token(request)}` };
  const sectorResponse = await request.get(`${api}/api/v1/sectors`, { headers });
  expect(sectorResponse.status()).toBe(200);
  const sector = (await sectorResponse.json())[0] as { id: string; name: string };
  const suffix = Date.now();
  const email = `driver.${suffix}@example.test`;
  const identity = cpf();
  const licenseNumber = String(suffix).slice(-11);
  const name = `Motorista Aceite ${suffix}`;
  await login(page);
  await page.goto('/motoristas/novo');
  await page.getByLabel('Nome completo', { exact: true }).fill(name);
  await page.getByLabel('CPF', { exact: true }).fill(identity);
  await page.getByLabel('Telefone', { exact: true }).fill('(79) 99999-1234');
  await page.getByLabel('Matrícula', { exact: true }).fill(`M-${suffix}`);
  await page.getByRole('combobox', { name: 'Setor', exact: true }).click();
  await page.getByRole('option', { name: sector.name, exact: true }).click();
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha inicial', { exact: true }).fill(password);
  await page.getByLabel('Número da CNH', { exact: true }).fill(licenseNumber);
  await page.getByRole('combobox', { name: 'Categoria da CNH', exact: true }).click();
  await page.getByRole('option', { name: 'D', exact: true }).click();
  await page.getByLabel('Validade da CNH', { exact: true }).fill('2030-12-31');
  await page
    .getByLabel('Arquivo CNH', { exact: true })
    .setInputFiles({ name: 'cnh-original.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByText('cnh-original.pdf', { exact: true })).toBeVisible();
  await captureVisualEvidence(
    page,
    testInfo,
    '01-registration-filled',
    'Cadastro preenchido com documento selecionado',
  );
  const registration = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/v1/drivers/registration',
  );
  await page.getByRole('button', { name: 'Cadastrar motorista', exact: true }).click();
  const saved = await registration;
  expect(saved.status(), await saved.text()).toBe(201);
  const driver = await saved.json();
  expect(driver).toMatchObject({
    name,
    email,
    cpf: identity,
    employeeNumber: `M-${suffix}`,
    phone: '79999991234',
    active: true,
  });
  await expect(page).toHaveURL(`/motoristas/${driver.id}`);
  await expect(page.getByText('Motorista cadastrado com sucesso.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.getByText(/cnh-original\.pdf/)).toBeVisible();
  await captureVisualEvidence(
    page,
    testInfo,
    '02-created-detail',
    'Motorista e documento cadastrados após recarga',
  );
  const documents = await (
    await request.get(`${api}/api/v1/drivers/${driver.id}/documents`, { headers })
  ).json();
  expect(documents).toHaveLength(1);
  const originalId = documents[0].id as string;
  const originalContent = await request.get(
    `${api}/api/v1/drivers/${driver.id}/documents/${originalId}/content`,
    { headers },
  );
  expect(originalContent.status()).toBe(200);
  expect(originalContent.headers()['cache-control']).toContain('no-store');
  expect(await originalContent.body()).toEqual(pdf);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar CNH versão 1', exact: true }).click();
  expect((await downloadPromise).suggestedFilename()).toBe('cnh-original.pdf');
  await page.getByRole('link', { name: 'Editar motorista', exact: true }).click();
  await page.getByLabel('Telefone', { exact: true }).fill('(79) 98888-4321');
  await page.getByRole('combobox', { name: 'Categoria da CNH', exact: true }).click();
  await page.getByRole('option', { name: 'E', exact: true }).click();
  await expect(page.getByLabel('Telefone', { exact: true })).toHaveValue('(79) 98888-4321');
  await captureVisualEvidence(
    page,
    testInfo,
    '03-edit-filled',
    'Edição preenchida antes de salvar',
  );
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page).toHaveURL(`/motoristas/${driver.id}`);
  await expect(page.getByText('Motorista atualizado com sucesso.', { exact: true })).toBeVisible();
  await expect(page.getByText('Telefone: 79988884321', { exact: true })).toBeVisible();
  await expect(page.getByText(/cnh-original\.pdf/)).toBeVisible();
  await captureVisualEvidence(page, testInfo, '04-edited-detail', 'Dados do motorista atualizados');
  const history = await (
    await request.get(`${api}/api/v1/drivers/${driver.id}/licenses`, { headers })
  ).json();
  expect(history).toHaveLength(2);
  expect(history.filter((item: { status: string }) => item.status === 'ACTIVE')).toHaveLength(1);
  await page.getByRole('button', { name: 'Atualizar CNH', exact: true }).click();
  await page
    .getByLabel('Arquivo do documento', { exact: true })
    .setInputFiles({ name: 'cnh-atualizada.pdf', mimeType: 'application/pdf', buffer: updatedPdf });
  await page.getByRole('button', { name: 'Salvar documento', exact: true }).click();
  await expect(
    page.getByText('Documento salvo com sucesso. O histórico foi preservado.', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText(/cnh-atualizada\.pdf/)).toBeVisible();
  await expect(page.getByText(/cnh-original\.pdf/)).toBeVisible();
  await captureVisualEvidence(
    page,
    testInfo,
    '05-document-updated',
    'Documento atualizado com histórico após recarga',
  );
  const updated = await (
    await request.get(`${api}/api/v1/drivers/${driver.id}/documents`, { headers })
  ).json();
  expect(updated).toHaveLength(2);
  const currentId = updated.find((item: { status: string }) => item.status === 'ACTIVE')
    .id as string;
  const driverHeaders = { Authorization: `Bearer ${await token(request, email, password)}` };
  for (const endpoint of [
    `/drivers/${driver.id}/documents`,
    `/drivers/${driver.id}/documents/${currentId}/content`,
  ]) {
    expect((await request.get(`${api}/api/v1${endpoint}`)).status()).toBe(401);
    expect(
      (await request.get(`${api}/api/v1${endpoint}`, { headers: driverHeaders })).status(),
    ).toBe(403);
  }
  expect(
    (
      await request.get(
        `${api}/api/v1/drivers/${crypto.randomUUID()}/documents/${currentId}/content`,
        { headers },
      )
    ).status(),
  ).toBe(404);
  const oversize = await request.post(`${api}/api/v1/drivers/${driver.id}/documents`, {
    headers,
    multipart: {
      type: 'IDENTIDADE',
      file: {
        name: 'grande.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
      },
    },
  });
  expect(oversize.status()).toBe(413);
  expect(await oversize.json()).toMatchObject({ code: 'UPLOAD_TOO_LARGE' });
  const duplicate = await request.post(`${api}/api/v1/drivers/registration`, {
    headers,
    multipart: {
      profile: {
        name: 'profile.json',
        mimeType: 'application/json',
        buffer: Buffer.from(
          JSON.stringify({
            name: 'Duplicado',
            email: `duplicate.${suffix}@example.test`,
            password,
            sectorId: sector.id,
            cpf: identity,
            licenseNumber: `X${suffix}`,
            licenseCategory: 'B',
            licenseExpiresAt: '2030-12-31',
          }),
        ),
      },
    },
  });
  expect(duplicate.status()).toBe(409);
  expect(errors).toEqual([]);
  writeFileSync(
    statePath,
    JSON.stringify(
      {
        id: driver.id,
        userId: driver.userId,
        name,
        email,
        cpf: identity,
        currentId,
        originalId,
        suffix,
      },
      null,
      2,
    ),
  );
});

test('reinicio da aplicacao preserva cadastro e documentos e permite desativacao', async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(180000);
  const state = JSON.parse(readFileSync(statePath, 'utf8')) as {
    id: string;
    userId: string;
    name: string;
    email: string;
    cpf: string;
    currentId: string;
    originalId: string;
    suffix: number;
  };
  const headers = { Authorization: `Bearer ${await token(request)}` };
  const persisted = await request.get(`${api}/api/v1/drivers/${state.id}`, { headers });
  expect(persisted.status()).toBe(200);
  expect(await persisted.json()).toMatchObject({
    name: state.name,
    email: state.email,
    cpf: state.cpf,
    phone: '79988884321',
    currentLicense: { category: 'E' },
  });
  for (const [id, bytes] of [
    [state.originalId, pdf],
    [state.currentId, updatedPdf],
  ] as const) {
    const document = await request.get(
      `${api}/api/v1/drivers/${state.id}/documents/${id}/content`,
      { headers },
    );
    expect(document.status()).toBe(200);
    expect(await document.body()).toEqual(bytes);
  }
  await login(page);
  await page.goto(`/motoristas/${state.id}`);
  await expect(page.getByText(/cnh-atualizada\.pdf/)).toBeVisible();
  await captureVisualEvidence(
    page,
    testInfo,
    '06-after-restart',
    'Cadastro e documentos preservados após reinício',
  );
  await page.goto('/motoristas');
  const row = page.getByRole('row').filter({ hasText: state.name });
  await row.getByRole('button', { name: 'Desativar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `Desativar o motorista ${state.name}?` });
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('row').filter({ hasText: state.name }).getByText('Inativo', { exact: true }),
  ).toBeVisible();
  await captureVisualEvidence(
    page,
    testInfo,
    '07-deactivated-list',
    'Listagem com motorista desativado',
    page.getByRole('row').filter({ hasText: state.name }).getByText('Inativo', { exact: true }),
  );
  const inactive = await request.get(`${api}/api/v1/drivers/${state.id}`, { headers });
  expect(await inactive.json()).toMatchObject({ active: false, userActive: true });
  expect(
    (await request.get(`${api}/api/v1/drivers/${state.id}/licenses`, { headers })).status(),
  ).toBe(200);
  expect(
    (
      await request.get(`${api}/api/v1/drivers/${state.id}/documents/${state.originalId}/content`, {
        headers,
      })
    ).status(),
  ).toBe(200);
});
