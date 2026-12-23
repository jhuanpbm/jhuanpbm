# Conduz APP

Trabalho de conclusão de curso de Sistemas de Informação do UniFOA, desenvolvido em 2026 por uma equipe de três alunos. O aplicativo conecta alunos e instrutores de direção para o agendamento de aulas práticas.

## Da busca ao pedido de aula

Avaliei as telas de login, catálogo e agendamento. No catálogo, o aluno consegue comparar preço e distância sem abrir cada perfil. Para descobrir quem atende em um sábado específico, porém, ele precisa consultar a agenda de cada profissional.

Propus incluir a data na busca inicial. Assim, quem só pode fazer aula no sábado veria primeiro os instrutores com vagas naquele dia. A equipe registrou a ideia como melhoria futura.

Também identifiquei uma dúvida na última etapa. A marca verde na tela de solicitação pode dar a impressão de que a aula está confirmada, embora o instrutor ainda precise aceitar o pedido.

## Como eu avaliaria a busca por data

| Situação | Resultado esperado |
| --- | --- |
| Dois instrutores, só um com horário livre no sábado | A busca retorna apenas o instrutor disponível. |
| Nenhum horário livre | A tela avisa o aluno e oferece a escolha de outro dia. |
| O aluno limpa o filtro | A lista completa volta a aparecer. |

Para comparar as versões, eu mediria o tempo até encontrar uma aula e quantas agendas o aluno precisa abrir.

## Tecnologias da equipe

O aplicativo móvel usa React Native. Uma API REST em Node.js processa os pedidos de aula e as regras de agendamento. O PostgreSQL armazena os registros de reserva.

[Voltar ao perfil](../README.md)
