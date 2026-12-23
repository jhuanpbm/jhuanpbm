# Sistema Pstory

Criei o Pstory para acompanhar minha evolução em um jogo com outros três jogadores. Quando alguém vende um item, o estoque do grupo diminui e cada integrante recebe um quarto do valor. O painel mostra quanto cabe a cada um e quais itens estão acabando.

**React · TypeScript · PostgreSQL · Supabase · Recharts · Vitest**

[Regras de negócio](src/lib/finance.ts) · [Testes](src/lib/finance.test.ts) · [Banco de dados](supabase/migrations/) · [Guia de instalação](GUIA.md)

![Painel com os quatro saldos, itens em estoque baixo e movimentações recentes](docs/painel.png)

As imagens mostram o aplicativo com nomes e movimentações fictícios. Este é um projeto pessoal, sem vínculo com a empresa responsável pelo jogo.

## O que acontece quando uma venda é cancelada?

O estorno devolve os itens ao estoque e desfaz o crédito dos quatro jogadores. A venda original continua no histórico. Essa regra permite conferir de onde veio uma diferença de saldo.

## Relatório semanal

Nesta simulação, 14 vendas somam R$ 3.240 e sete compras somam R$ 1.140. O resultado de R$ 2.100 corresponde a R$ 525 por jogador. Os gráficos mostram como o resultado variou durante a semana, e os dados podem ser exportados em CSV.

![Relatório de 12 a 18 de outubro com compras, vendas e resultado diário](docs/relatorios.png)

## Como verificar as regras

Os 11 testes cobrem a divisão dos valores, a baixa de estoque, os pagamentos e os estornos. A disputa pela última unidade e a entrega de notificações são simuladas em memória.

Com Node.js 22.12 ou mais recente da série 22, ou Node.js 24, execute os comandos abaixo. Os testes e a compilação funcionam sem conexão com o Supabase.

```sh
git clone https://github.com/jhuanpbm/jhuanpbm.git
cd jhuanpbm/projetos/pstory
npm ci
npm test
npm run build
```

Para usar as telas com uma base própria, siga o [guia de instalação](GUIA.md#criar-o-projeto-no-supabase).
