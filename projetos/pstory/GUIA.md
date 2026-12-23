# Guia técnico do Sistema Pstory

[Visão geral e imagens](README.md) · [Configurar o banco](#criar-o-projeto-no-supabase) · [Executar localmente](#rodar-localmente) · [Testar as regras](#testes) · [Publicar](#publicar-no-cloudflare-pages)

## Como o sistema funciona

| Camada | Responsabilidade |
| --- | --- |
| [Interface](src/pages/) | React e TypeScript para lançar movimentações, conferir saldos e exportar relatórios. Os gráficos usam Recharts. |
| [Regras de negócio](src/lib/finance.ts) | Cálculos de divisão, estoque, pagamentos e estornos. O módulo de [valores monetários](src/lib/money.ts) trabalha com unidades inteiras de quatro casas decimais. |
| [Dados](supabase/migrations/) | PostgreSQL no Supabase, com funções RPC, controle de acesso por linha (RLS) e registro de alterações. |
| [Atualização das telas](src/hooks/useRealtimeRefresh.ts) | Notificações do Supabase Realtime para atualizar as informações exibidas à equipe. |

O projeto usa Vite, inclui [manifesto](public/manifest.webmanifest) e [service worker](public/service-worker.js) para instalação como PWA e pode ser publicado no Cloudflare Pages.

## Estrutura

- [src/components](src/components/) reúne o layout, a navegação e os avisos.
- [src/lib](src/lib/) contém a integração com o Supabase, utilitários de moeda, exportação de CSV e datas no fuso `America/Sao_Paulo`.
- [supabase/link-users.example.sql](supabase/link-users.example.sql) é um exemplo de vínculo de contas criadas manualmente.

## Requisitos

- Node.js 22.12 ou mais recente da série 22, ou Node.js 24, com npm.
- Conta gratuita no Supabase.
- Conta no Cloudflare Pages, caso queira publicar nesse serviço.

## Criar o projeto no Supabase

1. Crie um projeto separado no [Supabase](https://supabase.com/) para esta demonstração. Use uma base vazia e contas de teste.
2. Acesse as configurações de API do projeto.
3. Copie a URL do projeto e a chave pública `anon`.
4. Mantenha a chave `service_role` fora do frontend.
5. Abra o editor SQL.
6. Execute os arquivos abaixo em ordem no banco de teste.

| Migração | Finalidade |
| --- | --- |
| [001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) | Cria tabelas, funções, políticas de acesso, índices e suporte ao Realtime. |
| [002_payment_history_pix_and_settlement_fix.sql](supabase/migrations/002_payment_history_pix_and_settlement_fix.sql) | Adiciona chaves Pix por integrante e histórico de pagamentos e ajusta a liquidação de saldos. |
| [003_product_rpc.sql](supabase/migrations/003_product_rpc.sql) | Adiciona as operações de produto por RPC. |
| [004_register_payment_v2.sql](supabase/migrations/004_register_payment_v2.sql) | Atualiza as funções de registro de pagamento. |
| [005_payment_compatibility.sql](supabase/migrations/005_payment_compatibility.sql) | Mantém compatibilidade com os nomes anteriores das funções de pagamento. |
| [006_block_zero_payments.sql](supabase/migrations/006_block_zero_payments.sql) | Evita registrar pagamentos quando o saldo já está zerado. |

Com as migrações aplicadas, o sistema inclui os seguintes recursos.

- Tabelas: members, profiles, products, transactions, transaction_items, stock_movements, ledger_entries, settlements e audit_logs.
- Integrantes fixos: Luna, Atlas, Orion e Vega.
- Funções RPC para finalizar compras, finalizar vendas, entrada orgânica, ajuste manual, pagamento individual, pagamento geral e estorno.
- Políticas RLS para permitir acesso somente a usuários autenticados e vinculados aos quatro integrantes.
- Triggers de atualização, auditoria e criação automática de perfil no cadastro.
- Realtime nas tabelas usadas pela aplicação.
- Chave Pix por integrante.
- Pagamentos com bloqueio transacional do saldo antes da compensação.

## Criar e vincular os quatro usuários

Opção A, pelo próprio app:

1. Rode o app localmente.
2. Clique em Criar conta.
3. Informe e-mail, senha e selecione o integrante.
4. Repita para Luna, Atlas, Orion e Vega.
5. Se a confirmação por e-mail estiver ativa, confirme cada e-mail antes do login.

Opção B, pelo painel do Supabase:

1. Crie os usuários em Authentication > Users.
2. Edite supabase/link-users.example.sql trocando os e-mails de exemplo pelos endereços das contas de teste.
3. Execute o SQL editado no SQL Editor.

Cada integrante só pode ficar vinculado a uma conta ativa.

## Rodar localmente

Em `projetos/pstory`, copie [.env.example](.env.example) para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com os valores públicos do projeto. Instale as dependências e inicie o Vite.

```sh
npm ci
npm run dev
```

Abra o endereço indicado no terminal. Para conferir a compilação local, use `npm run build` e depois `npm run preview`.

## Testes

```sh
npm test
```

Os 11 testes de [finance.test.ts](src/lib/finance.test.ts) usam Vitest e podem ser executados sem um banco conectado. A suíte cobre as regras abaixo.

1. Venda de R$ 400,00 adicionando R$ 100,00 para cada integrante.
2. Compra de R$ 200,00 retirando R$ 50,00 de cada integrante.
3. Compra deixando saldo negativo.
4. Vendedor sem parcela adicional.
5. Entrada orgânica sem impacto financeiro.
6. Venda reduzindo estoque.
7. Bloqueio de venda acima do estoque.
8. Pagamento zerando saldo sem apagar histórico.
9. Estorno restaurando estoque e saldos.
10. Simulação de duas vendas disputando a última unidade do estoque.
11. Entrega de um evento a quatro assinantes em memória.

Os dois últimos cenários usam simulações locais. Para validar o bloqueio de linhas do PostgreSQL e as notificações reais do Supabase Realtime, é necessário um teste de integração com sessões independentes.

## Publicar no Cloudflare Pages

1. Ao publicar a partir deste repositório, use `projetos/pstory` como pasta raiz do projeto.
2. No Cloudflare Pages, crie um projeto conectado ao repositório.
3. Selecione Vite como framework.
4. Use o comando de build `npm run build`.
5. Informe `dist` como diretório de saída.
6. Configure as variáveis de ambiente:
   - VITE_SUPABASE_URL
   - VITE_SUPABASE_ANON_KEY
7. Faça o deploy.

## Backup e exportação de dados

Pelo app:

- Acesse Configurações.
- Exporte produtos, transações, itens e livro financeiro em CSV.
- Em Relatórios, exporte o período filtrado em CSV.

Pelo Supabase:

- Use Table Editor para exportar tabelas em CSV quando necessário.
- Em projetos pagos existe backup automático; no plano gratuito, faça exportações periódicas.
- Para backup manual via CLI, use supabase db dump quando a CLI estiver configurada localmente.

## Regras importantes

- Todos os valores financeiros são armazenados no banco como numeric(14,4).
- Quantidades de estoque são inteiras.
- A interface exibe moeda em real brasileiro com duas casas.
- As RPCs do PostgreSQL fazem as alterações críticas em transação única.
- Vendas bloqueiam os produtos envolvidos com SELECT FOR UPDATE e conferem estoque no banco antes de concluir.
- O frontend usa somente a chave pública anon do Supabase.
- O service_role nunca deve ser colocado no .env do frontend.
- Se o navegador estiver offline, novas compras, vendas, pagamentos e alterações são bloqueadas.

## Fluxo de uso

1. Cadastre produtos.
2. Registre compras para aumentar estoque e descontar 25% de cada saldo.
3. Registre vendas para reduzir estoque e adicionar 25% de receita para cada saldo.
4. Use Estoque para entrada orgânica e ajuste manual sem impacto financeiro.
5. Use Saldos para registrar pagamentos individuais ou de todos.
6. Use Histórico para consultar impactos e estornar movimentações quando necessário.
7. Use Relatórios para acompanhar dia, semana, mês ou período personalizado.
