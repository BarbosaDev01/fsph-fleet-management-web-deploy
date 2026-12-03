import { expect, test } from '@playwright/test';
import { prepareDemoSession } from './demo-session';
test.beforeEach(async ({ page }) => prepareDemoSession(page));

for (const width of [1440, 768, 390]) {
  test(`UI: motorista vincula usuário sem veículo permanente em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/motoristas');
    await page.getByRole('button', { name: 'Vincular usuário existente' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Veículo')).toHaveCount(0);
    await dialog.getByRole('combobox', { name: 'Usuário motorista' }).click();
    await page.getByRole('option', { name: /Novo usuário motorista/ }).click();
    const created = page.waitForRequest(
      (request) =>
        new URL(request.url()).pathname === '/api/v1/drivers' && request.method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    expect((await created).postDataJSON()).toEqual({ userId: 'new-driver-user' });
    const row = page.getByRole('row').filter({ hasText: 'Novo usuário motorista' });
    await expect(row).toBeVisible();
    await page.reload();
    await expect(row).toBeVisible();
    await row.getByRole('link', { name: 'Detalhes', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Detalhes do motorista' })).toBeVisible();
    await expect(page.getByText('Identificador do usuário: new-driver-user')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

for (const width of [1440, 768, 390]) {
  test(`UI: cadastro completo com documento privado persiste após recarga em ${width}px`, async ({
    page,
  }) => {
    const driver = {
      id: 'complete-driver',
      userId: 'complete-user',
      name: 'Ana Motorista',
      email: 'ana@example.test',
      sectorId: 's1',
      sectorName: 'Administrativo',
      cpf: '11144477735',
      phone: '79999991234',
      employeeNumber: 'FSPH-42',
      active: true,
      userActive: true,
      currentLicense: {
        id: 'license1',
        licenseNumber: 'CNH-001',
        category: 'B',
        issuedOn: null,
        expiresOn: '2099-12-31',
        status: 'ACTIVE',
        expired: false,
        expiringWithin30Days: false,
      },
    };
    await page.route('**/api/v1/drivers/registration', async (route) => {
      const request = route.request();
      expect(request.headers().authorization).toBe('Bearer demo-e2e-token');
      expect(request.headers()['content-type']).toContain('multipart/form-data; boundary=');
      const body = request.postDataBuffer()!.toString();
      for (const part of [
        'name="profile"',
        '"name":"Ana Motorista"',
        '"cpf":"11144477735"',
        '"licenseNumber":"CNH-001"',
        'name="documentTypes"',
        'name="documents"; filename="cnh.pdf"',
        '%PDF-1.4',
      ])
        expect(body).toContain(part);
      return route.fulfill({ status: 201, json: driver });
    });
    await page.route('**/api/v1/drivers/complete-driver', (route) =>
      route.fulfill({ json: driver }),
    );
    await page.route('**/api/v1/drivers/complete-driver/documents', (route) =>
      route.fulfill({
        json: [
          {
            id: 'doc1',
            type: 'CNH',
            filename: 'cnh.pdf',
            contentType: 'application/pdf',
            size: 32,
            revision: 1,
            status: 'ACTIVE',
            createdAt: '2026-12-03T12:00:00Z',
          },
        ],
      }),
    );
    await page.route('**/api/v1/drivers/complete-driver/documents/doc1/content', (route) => {
      expect(route.request().headers().authorization).toBe('Bearer demo-e2e-token');
      return route.fulfill({
        contentType: 'application/pdf',
        headers: { 'Content-Disposition': 'attachment; filename="cnh.pdf"' },
        body: '%PDF-1.4 test',
      });
    });
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/motoristas/novo');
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
      await page.getByLabel(new RegExp(`^${label}`)).fill(value);
    await page.getByRole('combobox', { name: /^Setor/ }).click();
    await page.getByRole('option', { name: 'Administrativo' }).click();
    await page.getByRole('combobox', { name: /^Categoria da CNH/ }).click();
    await page.getByRole('option', { name: 'B', exact: true }).click();
    await page.getByLabel('Arquivo CNH', { exact: true }).setInputFiles({
      name: 'cnh.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 test'),
    });
    await expect(page.getByLabel(/^Veículo/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Cadastrar motorista' }).click();
    await expect(page).toHaveURL(/\/motoristas\/complete-driver$/);
    await expect(
      page.getByText('Motorista cadastrado com sucesso.', { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByText('CPF: 11144477735')).toBeVisible();
    await expect(page.getByText(/cnh.pdf ·/)).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar CNH versão 1' }).click();
    expect((await download).suggestedFilename()).toBe('cnh.pdf');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
