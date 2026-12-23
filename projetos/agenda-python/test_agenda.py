import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from openpyxl import load_workbook

from agenda import conflitos, gerar, ler, validar


def aula(n, hora, aluno="Lia", instrutor="Caio", duracao="50", dia="2026-10-19"):
    return validar(n, [dia, hora, duracao, aluno, instrutor])


class TestAgenda(unittest.TestCase):
    def test_aulas_consecutivas(self):
        self.assertEqual(conflitos([aula(2, "08:00"), aula(3, "08:50")]), {})

    def test_instrutor_com_espacos_e_caixa_diferente(self):
        aulas = [aula(3, "08:40", "Rita", " CAIO "), aula(2, "08:00")]
        self.assertEqual(conflitos(aulas), {2: ["Instrutor na linha 3"],
                                            3: ["Instrutor na linha 2"]})

    def test_aluno_com_dois_instrutores(self):
        aulas = [aula(2, "08:00"), aula(3, "08:30", instrutor="Bia")]
        self.assertEqual(conflitos(aulas)[2], ["Aluno na linha 3"])

    def test_duplicata_marca_os_dois_motivos(self):
        avisos = conflitos([aula(2, "08:00"), aula(3, "08:00")])
        self.assertEqual([len(avisos[i]) for i in (2, 3)], [2, 2])

    def test_aula_longa_cobre_duas_curtas(self):
        aulas = [aula(2, "08:00", duracao="150"), aula(3, "08:10", "Davi"),
                 aula(4, "09:20", "Noa")]
        self.assertEqual(len(conflitos(aulas)[2]), 2)

    def test_virada_do_dia(self):
        aulas = [aula(2, "23:40"), aula(3, "00:10", dia="2026-10-20")]
        self.assertEqual(set(conflitos(aulas)), {2, 3})

    def test_campos_invalidos(self):
        for campos in [dict(dia="2026-02-30"), dict(duracao="0"), dict(hora="24:10"),
                       dict(aluno="  "), dict(instrutor=""), dict(duracao="dez")]:
            with self.subTest(campos=campos), self.assertRaises(ValueError):
                aula(2, **dict({"hora": "09:10"}, **campos))

    def test_cabecalho_incorreto(self):
        with TemporaryDirectory() as pasta:
            arquivo = Path(pasta) / "entrada.csv"
            arquivo.write_text("aluno;data\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Cabeçalho"):
                ler(arquivo)

    def test_relatorio_e_protecao_contra_sobrescrita(self):
        with TemporaryDirectory() as pasta:
            destino = Path(pasta) / "agenda.xlsx"
            entrada = Path(__file__).with_name("exemplo.csv")
            self.assertEqual(gerar(entrada, destino), (3, 3, 1))
            livro = load_workbook(destino)
            self.assertEqual(livro["Erros"]["A2"].value, 7)
            self.assertEqual(livro["Agenda"]["F2"].value, "Livre")
            self.assertEqual(livro["Agenda"]["F3"].value, "Conflito")
            livro.close()
            with self.assertRaises(FileExistsError):
                gerar(entrada, destino)

    def test_nome_com_igual_exportado_como_texto(self):
        with TemporaryDirectory() as pasta:
            entrada = Path(pasta) / "entrada.csv"
            entrada.write_text("data;inicio;duracao_min;aluno;instrutor\n"
                               "2026-10-19;10:00;50;=1+1;Caio\n", encoding="utf-8-sig")
            destino = entrada.with_suffix(".xlsx")
            gerar(entrada, destino)
            livro = load_workbook(destino)
            self.assertEqual(livro["Agenda"]["D2"].data_type, "s")
            livro.close()


if __name__ == "__main__":
    unittest.main()
