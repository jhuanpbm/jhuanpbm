const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const site = new URL(process.env.SITE_URL || 'https://andaimes-volta-redonda.pages.dev/');
const arquivos = new Set([site.pathname, '/styles.css', '/script.js']);

for (const width of [390, 1366]) {
  test(`Catálogo e orçamento em ${width}px`, async (t) => {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    t.after(() => browser.close());
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      reducedMotion: 'reduce',
      serviceWorkers: 'block'
    });

    // Só carrega a página e os recursos necessários ao fluxo testado.
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== site.origin || request.method() !== 'GET') return route.abort();
      if (url.pathname === '/site-config.js') {
        return route.fulfill({
          contentType: 'application/javascript',
          body: 'window.SITE_CONFIG = { whatsapp: "5500000000000" };'
        });
      }
      return arquivos.has(url.pathname) ? route.continue() : route.abort();
    });

    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    // Captura a mensagem gerada sem abrir uma conversa ou contatar a empresa.
    await page.addInitScript(() => {
      window.pedidos = [];
      window.open = (url) => { window.pedidos.push(url); return null; };
    });
    await page.goto(site.href);
    const cards = page.locator('.product-card:visible h3');
    const nomes = await cards.allTextContents();
    assert.equal(nomes.length, 15);
    const opcoes = await page.locator('#quote-product option:not([value=""])').allTextContents();
    assert.deepEqual(opcoes, nomes, 'O catálogo e o formulário devem oferecer os mesmos itens');

    const filtro = page.getByRole('button', { name: 'Elevação', exact: true });
    await filtro.click();
    assert.equal(await filtro.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await cards.allTextContents(), ['Mini grua']);
    await page.getByRole('button', { name: 'Todos', exact: true }).click();
    assert.deepEqual(await cards.allTextContents(), nomes);

    const continuar = page.getByRole('button', { name: 'Continuar no WhatsApp' });
    await continuar.click();
    assert.equal(await page.evaluate(() => window.pedidos.length), 0, 'Exigir um equipamento');

    const produto = 'Andaime 1 × 1,5 m';
    await page.locator('#quote-product').selectOption({ label: produto });
    await page.getByLabel('Quantidade').fill('10 peças');
    await page.getByLabel('Período').fill('15 dias');
    await page.getByLabel('Cidade da obra').fill('Volta Redonda');
    await continuar.click();

    const pedidos = await page.evaluate(() => window.pedidos);
    assert.equal(pedidos.length, 1);
    const link = new URL(pedidos[0]);
    assert.equal(link.origin, 'https://wa.me');
    assert.equal(link.pathname, '/5500000000000');
    const mensagem = link.searchParams.get('text');
    for (const valor of [produto, '10 peças', '15 dias', 'Volta Redonda']) {
      assert.ok(mensagem.includes(valor), `Valor ausente na mensagem: ${valor}`);
    }
  });
}
