import { expect, test } from '@playwright/test';
import { prepareDemoSession } from './demo-session';
test.beforeEach(async ({ page }) => prepareDemoSession(page));
test.use({ channel: process.env.PLAYWRIGHT_CHANNEL });

test('HU30 operacional em produção consulta API autenticada sem dados demonstrativos', async ({
  page,
}) => {
  await page.route('**/api/v1/fuel-cards**', async (route) => {
    expect(route.request().headers().authorization).toBe('Bearer demo-e2e-token');
    await route.fulfill({ json: { content: [], number: 0, totalElements: 0, totalPages: 0 } });
  });
  const response = page.waitForResponse((result) =>
    new URL(result.url()).pathname.endsWith('/api/v1/fuel-cards'),
  );
  await page.goto('/cartoes-combustivel');
  expect((await response).ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Cartões de combustível' })).toBeVisible();
  await expect(page.getByText('Nenhum cartão encontrado', { exact: true })).toBeVisible();
  await expect(page.getByText('•••• 1042', { exact: true })).toHaveCount(0);
});

for (const path of [
  '/demonstracoes/cartoes-combustivel',
  '/demonstracoes/cartoes-combustivel/novo',
  '/demonstracoes/cartoes-combustivel/demo-1',
  '/demonstracoes/cartoes-combustivel/demo-1/editar',
]) {
  test(`HU30 sem mocks em produção: ${path}`, async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api') && !request.url().endsWith('/auth/me'))
        requests.push(request.url());
    });
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(0);
    await expect(page.getByText('•••• 1042', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('navigation')).toHaveCount(
      path.startsWith('/demonstracoes') ? 1 : 0,
    );
    await expect(page.getByRole('button', { name: /Salvar|Vincular|Confirmar/ })).toHaveCount(0);
    expect(requests).toEqual([]);
  });
}
