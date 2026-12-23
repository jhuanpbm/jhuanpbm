# Conferência de horários de aulas

Uma aula começa às 8h50 e termina às 9h40. Outra começa às 9h20, com o mesmo instrutor. Comparar apenas os horários de início deixaria esse conflito passar. O programa compara os intervalos e indica as duas linhas que precisam de revisão.

Esta demonstração foi criada para o portfólio a partir de uma situação da rotina de uma autoescola. Usa dados fictícios e funciona localmente, sem acesso a sistemas ou arquivos da empresa.

[Implementação](agenda.py) · [Exemplo de entrada](exemplo.csv) · [Testes](test_agenda.py)

## Como experimentar

Use Python 3.10 ou superior em um ambiente virtual ativo.

```sh
git clone https://github.com/jhuanpbm/jhuanpbm.git
cd jhuanpbm/projetos/agenda-python
python -m pip install -r requirements.txt
python agenda.py exemplo.csv agenda.xlsx
python -m unittest -v
```

O programa preserva arquivos existentes. Para repetir o exemplo, escolha outro nome de saída.

## Resultado do exemplo

A planilha tem duas abas. **Agenda** contém as seis aulas válidas em ordem cronológica. **Erros** indica por que a linha 7 ficou de fora.

| Linha do CSV | Aluno | Instrutor | Horário | Resultado |
| --- | --- | --- | --- | --- |
| 2 | Lia | Caio | 08:00–08:50 | Livre. A próxima aula começa no fim desta. |
| 3 | Davi | Caio | 08:50–09:40 | Caio também está na linha 4. |
| 4 | Rita | Caio | 09:20–10:10 | Caio está na linha 3 e Rita na linha 5. |
| 5 | Rita | Bia | 10:00–10:50 | Rita também está na linha 4. |
| 6 | Lia | Bia | 11:00–11:50 | Livre. |
| 7 | Noa | Caio | 12:00 | Duração inválida de zero minuto. |
| 8 | Lia | Caio | 08:00–08:50 | Livre. A aula acontece no dia seguinte. |

## Critérios da conferência

- O CSV usa UTF-8, ponto e vírgula e o cabeçalho de [exemplo.csv](exemplo.csv). A duração vai de 1 a 1.440 minutos.
- O programa agrupa as aulas por aluno e por instrutor. Desconsidera diferenças entre maiúsculas e minúsculas e espaços extras. Homônimos exigiriam identificadores únicos.
- Uma aula pode começar no instante em que outra termina. A comparação considera a data completa, inclusive quando a aula atravessa a meia-noite.
- O programa indica conflitos para revisão. A decisão sobre qual aula reagendar fica com a pessoa responsável pela agenda.
