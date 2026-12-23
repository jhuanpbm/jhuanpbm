# ConduzAPP

**Trabalho de conclusão de curso em Sistemas de Informação · UniFOA · 2026**

Desenvolvi o ConduzAPP com dois colegas para facilitar o agendamento de aulas práticas de direção. Participei da definição dos requisitos, do desenho das telas, da implementação e dos testes.

[Confirmação por código](#como-confirmamos-o-início-da-aula) · [Telas do aplicativo](#como-o-aluno-marca-uma-aula) · [Tecnologias](#tecnologias)

## Como confirmamos o início da aula

Propus usar um código para registrar o momento em que o aluno e o instrutor se encontram. A equipe implementou a ideia no aplicativo.

O aluno recebe um código de seis dígitos para cada aula e o informa ao instrutor no encontro. Só o instrutor daquela aula pode validar o código. Se a aula está marcada para as 14h, por exemplo, ele pode confirmá-la das 14h às 14h10.

[Implementação da confirmação](https://github.com/Samuellima1704/ConduzAPP/blob/e62c26e61644be12dd0a9fd4564ef8303462b2f1/functions/start-code.js#L83-L127) · [Testes das permissões e do prazo de confirmação](https://github.com/Samuellima1704/ConduzAPP/blob/e62c26e61644be12dd0a9fd4564ef8303462b2f1/tests/features.test.cjs#L245-L337)

## Como o aluno marca uma aula

O aluno busca um instrutor pelo nome ou pela região, compara os preços e escolhe um horário. O instrutor recebe o pedido e precisa aceitá-lo antes que o aplicativo libere o pagamento simulado.

| Busca de instrutores | Escolha do horário | Acompanhamento das aulas |
| :---: | :---: | :---: |
| <img src="https://raw.githubusercontent.com/Samuellima1704/ConduzAPP/e62c26e61644be12dd0a9fd4564ef8303462b2f1/docs/visual/revisao-final/02-home.jpg" width="220" alt="Lista de instrutores com região, veículo e preço por aula"> | <img src="https://raw.githubusercontent.com/Samuellima1704/ConduzAPP/e62c26e61644be12dd0a9fd4564ef8303462b2f1/docs/visual/revisao-final/04-agendamento.jpg" width="220" alt="Agenda do instrutor com seleção de data e horário"> | <img src="https://raw.githubusercontent.com/Samuellima1704/ConduzAPP/e62c26e61644be12dd0a9fd4564ef8303462b2f1/docs/visual/revisao-final/06-agendamentos.jpg" width="220" alt="Lista com uma aula aguardando pagamento e outra concluída"> |

[Telas de demonstração do projeto](https://github.com/Samuellima1704/ConduzAPP/tree/e62c26e61644be12dd0a9fd4564ef8303462b2f1/docs/visual/revisao-final)

## O que acontece quando o aluno pede duas aulas seguidas?

Cada aula dura 50 minutos, com 10 minutos de intervalo. Para começar às 14h, o aluno precisa encontrar vagas às 14h e às 15h com o mesmo instrutor.

- A [tela de agendamento](https://github.com/Samuellima1704/ConduzAPP/blob/e62c26e61644be12dd0a9fd4564ef8303462b2f1/src/app/painel.tsx#L537-L545) só mostra a opção das 14h para o pacote se houver vaga às 15h.
- Ao receber o pedido, o [servidor confere os dois horários](https://github.com/Samuellima1704/ConduzAPP/blob/e62c26e61644be12dd0a9fd4564ef8303462b2f1/functions/domain.js#L606-L645) e verifica se o aluno já tem outra aula no período.
- Se outra pessoa reservar o horário das 15h enquanto o aluno decide, o pedido inteiro é recusado. Um [teste automatizado](https://github.com/Samuellima1704/ConduzAPP/blob/e62c26e61644be12dd0a9fd4564ef8303462b2f1/tests/features.test.cjs#L518-L559) confere se o pedido recusado deixou a agenda intacta.

## Proposta de melhoria na busca por data

Ao avaliar o agendamento, percebi que um aluno que só pode fazer aulas no sábado precisa abrir a agenda de cada instrutor para descobrir quem tem vaga. Propus incluir a data na busca inicial para mostrar apenas os instrutores disponíveis naquele dia. No código disponível no GitHub, a escolha da data ainda ocorre depois da seleção do instrutor.

## Tecnologias

Usamos **React Native, Expo e TypeScript** no aplicativo. O **Firebase Authentication** gerencia o acesso dos usuários. As [Cloud Functions em Node.js](https://github.com/Samuellima1704/ConduzAPP/blob/e62c26e61644be12dd0a9fd4564ef8303462b2f1/functions/index.js) processam as reservas, e o aplicativo acompanha as [atualizações do Cloud Firestore](https://github.com/Samuellima1704/ConduzAPP/blob/e62c26e61644be12dd0a9fd4564ef8303462b2f1/src/services/session.tsx#L231-L244) para manter as agendas em dia.

[Voltar ao meu perfil](../README.md) · [Repositório original da equipe](https://github.com/Samuellima1704/ConduzAPP)
