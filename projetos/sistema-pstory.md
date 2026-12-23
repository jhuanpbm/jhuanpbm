# Sistema Pstory

Aplicação web para controle de estoque e divisão de valores entre integrantes de uma equipe. O código-fonte é privado. Os números abaixo são fictícios.

## O que acontece quando uma venda é estornada?

Uma venda afeta o estoque e o saldo da equipe. Se ela for cancelada, o sistema precisa devolver as unidades ao estoque, reverter o valor distribuído e manter o histórico para consulta.

Neste exemplo, uma equipe de quatro pessoas registra uma venda de duas unidades a R$ 60 cada.

| Etapa | Unidades em estoque | Saldo de cada integrante |
| --- | ---: | ---: |
| Antes da venda | 10 | R$ 0,00 |
| Venda de duas unidades | 8 | R$ 30,00 |
| Estorno da venda | 10 | R$ 0,00 |

Uma reposição de estoque sem custo tem outro comportamento. Ela aumenta a quantidade disponível e mantém os saldos.

## Como organizei a aplicação

- **Operação diária.** Na interface em React e TypeScript, a equipe registra compras e vendas, confere produtos com estoque baixo e consulta as movimentações recentes.
- **Dados.** O PostgreSQL registra as transações e seus efeitos no estoque e nos saldos. As funções do banco conferem a quantidade disponível antes de concluir uma venda. A autenticação e as atualizações em tempo real usam o Supabase.
- **Relatórios.** É possível comparar compras, vendas e resultados por período, consultar os produtos mais vendidos e exportar dados em CSV.

## Como verifiquei as regras

A suíte tem 11 testes automatizados em Vitest. Entre os cenários estão a tentativa de vender mais unidades do que o estoque disponível, a divisão dos valores, o estorno de uma venda e a preservação do histórico depois de um pagamento.

Os testes de disputa pela última unidade e de entrega de notificações usam simulações em memória. A validação desses dois fluxos no ambiente real exige sessões independentes conectadas ao banco.

[Voltar ao perfil](../README.md)
