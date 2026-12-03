import { expect, test } from '@playwright/test';
import { prepareDemoSession } from './demo-session';
test.beforeEach(async ({ page }) => prepareDemoSession(page));

for (const width of [1440, 768, 390]) {
  test(`UI: veículo cria, edita, recarrega e desativa em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/demonstracoes/frota/veiculos/novo');
    await expect(page).toHaveURL(/\/veiculos\/novo$/);
    const form = page.getByRole('form', { name: 'Cadastro de veículo' });
    await expect(form).toBeVisible();
    for (const [label, value] of Object.entries({
      Placa: 'XYZ9A12',
      Modelo: 'Van de teste',
      Capacidade: '8',
      'Tipo de uso': 'Coleta',
      'Quilometragem atual (km)': '100',
    }))
      await form.getByLabel(label, { exact: true }).fill(value);
    const create = page.waitForRequest(
      (request) =>
        new URL(request.url()).pathname === '/api/v1/vehicles' && request.method() === 'POST',
    );
    await form.getByRole('button', { name: 'Cadastrar veículo' }).click();
    expect((await create).postDataJSON()).toEqual({
      sectorId: null,
      plate: 'XYZ9A12',
      model: 'Van de teste',
      capacity: 8,
      usageType: 'Coleta',
      currentOdometerKm: 100,
    });
    await expect(page.getByText('Veículo cadastrado com sucesso.', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Editar veículo', exact: true }).click();
    await page.getByLabel('Modelo', { exact: true }).fill('Van atualizada');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Veículo atualizado com sucesso.', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'XYZ9A12 · Van atualizada' })).toBeVisible();
    await page.getByRole('link', { name: 'Voltar aos veículos' }).click();
    const row = page.getByRole('row').filter({ hasText: 'XYZ9A12' });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Desativar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
    await expect(row).toContainText('Inativo');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
