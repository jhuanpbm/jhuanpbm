# Partilha

Criei o Partilha por iniciativa própria para acompanhar minha evolução em um jogo com outros três jogadores. O projeto é independente e não tem vínculo com a empresa responsável pelo jogo. Queria saber quais itens ainda estavam disponíveis, quanto cabia a cada jogador depois de uma negociação e como os resultados variavam de uma semana para outra.

Desenvolvi uma aplicação web que reúne essas informações e permite consultar o histórico de compras e vendas do grupo. A versão pública usa nomes fictícios e pode ser testada sem acesso ao banco do grupo.

[Ver código](partilha/) · [Consultar os testes](partilha/src/lib/finance.test.ts) · [Ver relatório semanal](partilha/README.md#relatório-semanal)

![Painel do Partilha com dados de demonstração](partilha/docs/painel.png)

## Exemplo de uma venda dentro do jogo

Considere um grupo de quatro jogadores com dez itens em estoque. Dois itens são vendidos por 60 moedas cada. O sistema dá baixa nos itens e divide as 120 moedas entre os quatro jogadores. Se a venda for cancelada, o estorno precisa devolver os itens e reverter os saldos sem apagar o histórico.

| Exemplo fictício | Itens no estoque | Saldo de cada jogador |
| --- | ---: | ---: |
| Antes da venda | 10 | 0 moedas |
| Após a venda | 8 | 30 moedas |
| Após o estorno | 10 | 0 moedas |

Obter um item no jogo sem gastar moedas também é uma situação prevista. Nesse caso, apenas a quantidade em estoque aumenta.

## Implementação

- **Interface.** Com React e TypeScript, criei as telas de registro de movimentações, consulta de saldos e acompanhamento dos itens com estoque baixo.
- **Banco de dados.** O PostgreSQL registra as transações e verifica a quantidade disponível antes de concluir uma venda. O Supabase fornece autenticação e atualizações em tempo real.
- **Relatórios.** Os gráficos mostram compras, vendas e resultados por período. Também é possível consultar os itens mais vendidos e exportar os dados em CSV.

## Testes

A suíte em Vitest inclui 11 testes automatizados. Os cenários verificam, por exemplo, se o sistema impede vendas acima da quantidade disponível e se o estorno recompõe o estoque e o saldo de cada jogador.

Os testes de disputa pela última unidade e de entrega de notificações usam simulações em memória. A validação desses dois fluxos no ambiente real exige sessões independentes conectadas ao banco.

[Voltar ao perfil](../README.md)

