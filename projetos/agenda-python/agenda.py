"""Confere a agenda de aulas de um dia ou período e exporta a revisão para Excel."""

import argparse
import csv
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Iterable

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

COLUNAS = ("data", "inicio", "duracao_min", "aluno", "instrutor")


@dataclass(frozen=True)
class Aula:
    linha: int
    inicio: datetime
    fim: datetime
    aluno: str
    instrutor: str


def validar(linha: int, campos: list[str]) -> Aula:
    if len(campos) != len(COLUNAS):
        raise ValueError("Quantidade incorreta de campos")
    data, hora, minutos, aluno, instrutor = (" ".join(c.split()) for c in campos)
    if not aluno or not instrutor:
        raise ValueError("Informe aluno e instrutor")
    instante = f"{data} {hora}"
    formato = "%Y-%m-%d %H:%M"
    try:
        inicio = datetime.strptime(instante, formato)
        if inicio.strftime(formato) != instante or inicio.year < 1900:
            raise ValueError
    except ValueError:
        raise ValueError("Confira a data (AAAA-MM-DD) e o horário (HH:MM)") from None
    if not minutos.isdecimal() or len(minutos) > 4 or not 1 <= int(minutos) <= 1440:
        raise ValueError("A duração deve ser de 1 a 1440 minutos")
    try:
        fim = inicio + timedelta(minutes=int(minutos))
    except OverflowError:
        raise ValueError("Fim da aula fora do intervalo de datas") from None
    return Aula(linha, inicio, fim, aluno, instrutor)


def ler(arquivo: Path) -> tuple[list[Aula], list[tuple[int, str]]]:
    aulas, erros = [], []
    with arquivo.open(encoding="utf-8-sig", newline="") as entrada:
        dados = csv.reader(entrada, delimiter=";", strict=True)
        if next(dados, None) != list(COLUNAS):
            raise ValueError("Cabeçalho esperado: " + ";".join(COLUNAS))
        for campos in dados:
            if not campos:
                continue
            try:
                aulas.append(validar(dados.line_num, campos))
            except ValueError as erro:
                erros.append((dados.line_num, str(erro)))
    return sorted(aulas, key=lambda a: a.inicio), erros


def conflitos(aulas: Iterable[Aula]) -> dict[int, list[str]]:
    """Marca os dois lados de cada sobreposição, inclusive na virada do dia."""
    ativas = defaultdict(list)
    avisos = defaultdict(list)
    for aula in sorted(aulas, key=lambda a: a.inicio):
        for papel, nome in (("Aluno", aula.aluno), ("Instrutor", aula.instrutor)):
            chave = (papel, nome.casefold())
            grupo = [a for a in ativas[chave] if a.fim > aula.inicio]
            for outra in grupo:
                avisos[aula.linha].append(f"{papel} na linha {outra.linha}")
                avisos[outra.linha].append(f"{papel} na linha {aula.linha}")
            ativas[chave] = grupo + [aula]
    return dict(avisos)


def formatar(aba, larguras):
    aba.freeze_panes = "A2"
    aba.auto_filter.ref = aba.dimensions
    for i, largura in enumerate(larguras, 1):
        aba.column_dimensions[get_column_letter(i)].width = largura
    for celula in aba[1]:
        celula.font = Font(color="FFFFFF", bold=True)
        celula.fill = PatternFill("solid", fgColor="163552")


def gerar(entrada: Path, destino: Path) -> tuple[int, int, int]:
    if destino.suffix.lower() != ".xlsx":
        raise ValueError("A saída deve ter extensão .xlsx")
    aulas, erros = ler(entrada)
    avisos = conflitos(aulas)
    livro = Workbook()
    agenda = livro.active
    agenda.title = "Agenda"
    agenda.append(["Linha", "Início", "Fim", "Aluno", "Instrutor", "Situação", "Motivo"])
    for aula in aulas:
        motivos = avisos.get(aula.linha, [])
        agenda.append([aula.linha, aula.inicio, aula.fim, aula.aluno, aula.instrutor,
                       "Conflito" if motivos else "Livre", " | ".join(motivos)])
        linha = agenda[agenda.max_row]
        for celula in linha[1:3]:
            celula.number_format = "dd/mm/yyyy hh:mm"
        for celula in linha[3:5]:
            celula.data_type = "s"  # Nomes são texto, inclusive se começarem com '='.
        linha[5].fill = PatternFill("solid", fgColor="FFE1CB" if motivos else "D5F1E5")
    formatar(agenda, [10, 22, 22, 26, 26, 16, 58])
    invalidas = livro.create_sheet("Erros")
    invalidas.append(["Linha", "Correção necessária"])
    for erro in erros:
        invalidas.append(erro)
    formatar(invalidas, [10, 64])
    with destino.open("xb") as saida:
        livro.save(saida)
    return len(aulas) - len(avisos), len(avisos), len(erros)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("entrada", type=Path, help="Arquivo CSV da agenda")
    parser.add_argument("destino", type=Path, help="Novo arquivo .xlsx")
    args = parser.parse_args()
    try:
        livres, revisar, erros = gerar(args.entrada, args.destino)
    except FileExistsError:
        parser.error("O arquivo de destino já existe. Escolha outro nome.")
    except (OSError, ValueError, csv.Error) as erro:
        parser.error(str(erro))
    print(f"{livres} sem conflito | {revisar} com conflito | Linhas inválidas: {erros}")
