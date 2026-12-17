"""Testes estáticos do painel para o aviso "nenhuma_saida_conectada" (v2.8.12).

O gerente (capacidade "musica", sem "som") vê só esse aviso de som, sem botão que abra telas do ADM e sem o tile.
Só lê static/app.js e static/index.html.

    python -m unittest tests.test_painel_aviso_sem_caixa -v
"""
from __future__ import annotations

import re
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
HTML = (RAIZ / "static" / "index.html").read_text(encoding="utf-8")
JS = (RAIZ / "static" / "app.js").read_text(encoding="utf-8")


def _funcao(nome: str) -> str:
    ini = JS.index(f"function {nome}(")
    fim = JS.index("\n  }\n", ini)
    return JS[ini:fim]


class TesteAvisoSemCaixa(unittest.TestCase):
    def test_codigo_esta_nos_avisos_fixos(self) -> None:
        m = re.search(r"const SOM_AVISOS_FIXOS = \[([^\]]*)\]", JS)
        self.assertIsNotNone(m)
        self.assertIn('"nenhuma_saida_conectada"', m.group(1))
        self.assertIn('const SOM_AVISO_GERENTE = "nenhuma_saida_conectada"', JS)

    def test_notices_aceita_musica(self) -> None:
        tag = re.search(r'<section\b[^>]*\bid="som-notices"[^>]*>', HTML).group(0)
        perms = re.search(r'data-perm="([^"]*)"', tag).group(1).split()
        self.assertEqual({"som", "musica"}, set(perms))

    def test_tile_continua_so_som(self) -> None:
        tag = re.search(r'<button\b[^>]*\bid="som-tile"[^>]*>', HTML).group(0)
        self.assertIn('data-perm="som"', tag)
        self.assertIn('somAplicarTile(pode("som") ? somTileView(d) : null)', JS)

    def test_poll_habilitado_para_musica(self) -> None:
        self.assertIn('scheduler.add("som-estado", pollSomEstado, 10000, { immediate: true, enabled: () => pode("som") || pode("musica") });', JS)
        # a lista do assistente continua só do ADM
        self.assertRegex(JS, r'scheduler\.add\("som-saidas", pollSomSaidas, 1000, \{ enabled: \(\) => somAberto && pode\("som"\) \}\)')

    def test_filtro_para_quem_nao_tem_som(self) -> None:
        f = _funcao("somAplicarAvisos")
        self.assertIn('const completo = pode("som")', f)
        self.assertIn("(completo || a.codigo === SOM_AVISO_GERENTE)", f)
        self.assertIn("somComoCorrigir, completo]", f)  # trocar de perfil refaz o cartão
        self.assertIn("if (completo) acoes.appendChild(somBotaoTexto(\"Ver saídas de som\", \"abrir\"))", f)

    def test_toasts_de_som_continuam_so_do_adm(self) -> None:
        f = _funcao("somToasts")
        self.assertRegex(f, r'if \(!pode\("som"\) \|\|[^\n]*\) return;')

    def test_cartao_vermelho_com_como_corrigir(self) -> None:
        f = _funcao("somAplicarAvisos")
        self.assertRegex(f, r"const bad = [^;]*a\.codigo === SOM_AVISO_GERENTE")
        self.assertIn('a.codigo === "padrao_windows_mudou" || a.codigo === SOM_AVISO_GERENTE', f)
        self.assertIn("conector VERDE (saída, desenho de fone)", f)
        self.assertIn("textContent", JS)
        self.assertNotIn("innerHTML", f)


if __name__ == "__main__":
    unittest.main()
