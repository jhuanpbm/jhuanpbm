# Testes do catálogo e do orçamento

O [teste em JavaScript](andaimes.test.cjs) executa o mesmo fluxo com janelas de 390 e 1366 pixels de largura em Chromium. Ele usa o executor de testes do Node.js e o Playwright.

## O que o teste verifica

- Os 15 itens do catálogo também aparecem, na mesma ordem, na seleção do formulário.
- Ao escolher **Elevação**, a página mostra apenas a mini grua e indica o filtro ativo. **Todos** restaura a lista.
- O formulário exige a seleção de um equipamento.
- O link do WhatsApp contém o equipamento, a quantidade, o período e a cidade informados, inclusive caracteres como “×” e “ç”.

O teste substitui o telefone por um número fictício e intercepta a abertura da conversa para inspecionar a URL. As páginas do WhatsApp e os scripts de rastreamento ficam bloqueados.

## Execução

Com Node.js 22 ou 24 e npm instalados, execute estes comandos a partir da raiz deste repositório.

```sh
cd testes
npm install
npx playwright install chromium
npm test
```

Por padrão, o teste lê o HTML, o CSS e o JavaScript do [site publicado](https://andaimes-volta-redonda.pages.dev/). Para validar uma cópia local, defina a variável de ambiente `SITE_URL` com o endereço do servidor local antes de executar `npm test`. Por exemplo, no Bash, use `SITE_URL=http://127.0.0.1:8000/ npm test`. Se a lista de produtos mudar, revise as expectativas do teste com base no novo catálogo.

[Voltar ao projeto](../projetos/andaimes-vr.md)
