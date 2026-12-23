# Conduz APP

Projeto de conclusão de curso em Sistemas de Informação no UniFOA, desenvolvido por uma equipe de três alunos em 2026. O aplicativo conecta alunos a instrutores de direção e permite solicitar aulas práticas.

## O que analisei

Avaliei as telas de login, catálogo de instrutores e agendamento com as heurísticas de Nielsen e os critérios ergonômicos de Bastien e Scapin. Na busca, examinei como um aluno que só pode fazer aula no sábado encontraria um instrutor livre naquele dia.

| Etapa | O que observei | Efeito para o aluno |
| --- | --- | --- |
| Comparar instrutores | Preço e distância aparecem nos cartões. | É possível comparar as opções na mesma tela. |
| Escolher o dia | A disponibilidade fica na agenda de cada profissional. | O aluno precisa abrir várias agendas até encontrar um horário. |
| Solicitar a aula | A tela confirma o envio do pedido enquanto o instrutor ainda precisa aceitá-lo. | A marca verde pode dar a impressão de que a aula já está confirmada. |

## Melhoria proposta para a busca

Propus um filtro por data no catálogo. O aluno escolheria o dia antes de abrir os perfis e veria os instrutores com pelo menos um horário livre. A proposta ficou registrada como evolução futura do aplicativo.

### Como eu validaria a proposta

- Com dois instrutores e apenas um deles disponível no sábado, o filtro deve exibir somente o profissional disponível.
- Se não houver horários, a tela deve informar isso e permitir escolher outro dia.
- Ao limpar o filtro, o catálogo deve voltar a exibir os demais instrutores.

Para comparar as duas versões, eu mediria quantas agendas o aluno precisa abrir e quanto tempo leva até encontrar um horário compatível.

## Tecnologias usadas pela equipe

| Componente | Tecnologia | Função |
| --- | --- | --- |
| Aplicativo móvel | React Native | Interface de busca e agendamento para Android e iOS |
| API REST | Node.js | Processamento de solicitações e regras de agendamento |
| Banco de dados | PostgreSQL | Armazenamento dos registros de agendamento |

[Voltar ao perfil](../README.md)
