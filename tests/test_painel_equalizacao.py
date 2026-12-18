"""Testes estáticos da aba "Equalização" da voz (v2.8.13): só o ADM (capacidade voz_volume).

Só lê static/app.js e static/index.html.

    python -m unittest tests.test_painel_equalizacao -v
"""
from __future__ import annotations

import re
import unittest
from pathlib import Path

import contas

RAIZ = Path(__file__).resolve().parent.parent
HTML = (RAIZ / "static" / "index.html").read_text(encoding="utf-8")
JS = (RAIZ / "static" / "app.js").read_text(encoding="utf-8")

CHAVES = ("eq_grave", "eq_medio", "eq_agudo", "eq_reforco")
RANGES = {"eq-grave-range": ("-12", "12"), "eq-medio-range": ("-12", "12"),
          "eq-agudo-range": ("-12", "12"), "eq-reforco-range": ("0", "12")}


def _tag(elemento_id: str) -> str:
    m = re.search(r'<[a-z]+\b[^>]*\bid="' + re.escape(elemento_id) + r'"[^>]*>', HTML)
    if m is None:
        raise AssertionError(f"#{elemento_id} não está no index.html")
    return m.group(0)


def _funcao(nome: str) -> str:
    ini = JS.index(f"function {nome}(")
    fim = JS.index("\n  }\n", ini)
    return JS[ini:fim]


def _attr(tag: str, nome: str) -> str:
    m = re.search(r'\b' + nome + r'="([^"]*)"', tag)
    if m is None:
        raise AssertionError(f"{nome} ausente em {tag}")
    return m.group(1)


class TesteHtmlEqualizacao(unittest.TestCase):
    def test_aba_e_painel_so_para_quem_tem_voz_volume(self) -> None:
        for elemento_id in ("tab-eq", "panel-eq"):
            with self.subTest(elemento=elemento_id):
                self.assertEqual("voz_volume", _attr(_tag(elemento_id), "data-perm"))
        self.assertIn("voz_volume", contas.CAPACIDADES)
        self.assertFalse(contas.pode("gerente", "voz_volume"))
        self.assertFalse(contas.pode("funcionario", "voz_volume"))
        self.assertIn('aria-controls="panel-eq"', _tag("tab-eq"))
        self.assertIn('data-value="eq"', _tag("tab-eq"))

    def test_quatro_ranges_com_limites_corretos(self) -> None:
        for elemento_id, (mn, mx) in RANGES.items():
            with self.subTest(range=elemento_id):
                tag = _tag(elemento_id)
                self.assertIn('type="range"', tag)
                self.assertEqual(mn, _attr(tag, "min"))
                self.assertEqual(mx, _attr(tag, "max"))
                self.assertEqual("1", _attr(tag, "step"))
                self.assertEqual("0", _attr(tag, "value"))
                self.assertRegex(HTML, r'<label\b[^>]*\bfor="' + elemento_id + '"')

    def test_textos_para_leigo(self) -> None:
        for texto in (
            "Grave deixa a voz mais encorpada; Médio, mais presente; Agudo, mais nítida; Reforço deixa tudo mais alto.",
            "A proteção dos amplificadores continua: mesmo com o reforço no máximo, a voz não passa do limite de segurança.",
            "A equalização só funciona com o limitador ligado.",
            "Para ouvir o resultado, use o Teste das caixas ou faça um anúncio.",
            "Restaurar padrão",
        ):
            with self.subTest(texto=texto):
                self.assertIn(texto, HTML)

    def test_sem_inline(self) -> None:
        ini = HTML.index('id="panel-eq"')
        painel = HTML[ini:HTML.index("COLUNA: MÚSICA", ini)]
        self.assertNotRegex(painel, r"\bon[a-z]+=")
        self.assertNotRegex(painel, r"\bstyle=")
        self.assertNotIn("<script", painel)


class TesteJsEqualizacao(unittest.TestCase):
    def test_usa_pode_voz_volume(self) -> None:
        self.assertIn("const on = voz.carregada && podeVozVolume() && limitadorOn;", _funcao("eqHabilitar"))
        self.assertIn('panelEq.classList.toggle("perm-off", !podeVozVolume())', JS)
        self.assertIn('tabEq.classList.toggle("perm-off", !podeVozVolume())', JS)
        self.assertIn('name === "eq" && podeVozVolume()', JS)

    def test_chaves_exatas_do_contrato(self) -> None:
        for chave in CHAVES:
            with self.subTest(chave=chave):
                self.assertRegex(JS, r"\b" + chave + r": \{ range: \$\(\"eq-")
                self.assertIn(f"{chave}: 0", JS)  # padrão em voz = {...}
        self.assertIn("eq_reforco: { range: $(\"eq-reforco-range\"), valor: $(\"eq-reforco-value\"), min: 0, max: 12 }", JS)
        self.assertIn("eq_grave: { range: $(\"eq-grave-range\"), valor: $(\"eq-grave-value\"), min: -12, max: 12 }", JS)

    def test_salva_ao_soltar_pelo_caminho_serializado(self) -> None:
        self.assertIn('range.addEventListener("change"', JS)
        self.assertIn("vozAgendar({ [campo]: n })", JS)
        self.assertIn('range.addEventListener("input", () => {', JS)
        self.assertNotIn('postJSON("/api/voz", { eq_', JS)

    def test_arrasto_protege_o_range_do_vozaplicar(self) -> None:
        self.assertIn("const eqArrastando = new Set();", JS)
        ini = JS.index('range.addEventListener("input"')
        bloco = JS[ini:JS.index("\n  }\n", ini)]
        for evento in ("input", "blur", "change"):
            self.assertIn(f'range.addEventListener("{evento}"', bloco)
        self.assertIn("eqArrastando.add(campo)", bloco)
        self.assertEqual(2, bloco.count("eqArrastando.delete(campo)"))
        self.assertIn("range.value = String(voz[campo])", bloco)

    def test_restaurar_padrao_zera_as_quatro(self) -> None:
        ini = JS.index('eqReset.addEventListener("click"')
        bloco = JS[ini:JS.index("\n  });", ini)]
        self.assertIn('.range.value = "0"', bloco)
        self.assertIn("corpo[campo] = 0", bloco)
        self.assertIn("vozAgendar(corpo)", bloco)

    def test_menos_tipografico_e_sinal(self) -> None:
        f = _funcao("eqTexto")
        self.assertIn("\\u2212", f)
        self.assertIn('"+"', f)
        self.assertIn('" dB"', f)

    def test_limitador_desligado_desabilita_e_avisa(self) -> None:
        f = _funcao("eqHabilitar")
        self.assertIn("limitadorSwitch.checked", f)
        self.assertIn("range.disabled = !on", f)
        self.assertIn("eqLimitadorOff.hidden = limitadorOn", f)
        self.assertIn("eqHabilitar();", _funcao("updateLimitador"))
        self.assertIn("eqHabilitar();", _funcao("vozHabilitar"))

    def test_estado_vem_do_get_e_volta_no_erro(self) -> None:
        self.assertIn("eqValido(campo, v[campo]) && !vozCampoPendente(campo) && !eqArrastando.has(campo)", _funcao("vozAplicar"))
        self.assertIn("campo in corpo && !vozCampoPendente(campo)", _funcao("vozGravar"))

    def test_sem_innerhtml_nas_funcoes_novas(self) -> None:
        for nome in ("eqTexto", "eqRotulo", "eqHabilitar"):
            with self.subTest(funcao=nome):
                f = _funcao(nome)
                self.assertNotIn("innerHTML", f)
                self.assertNotIn("insertAdjacentHTML", f)
        ini = JS.index("// v2.8.13: equalização. Grava ao SOLTAR")
        bloco = JS[ini:JS.index('/** "Ouvir" toca no volume GRAVADO', ini)]
        self.assertNotIn("innerHTML", bloco)
        self.assertNotIn("eval(", bloco)

    def test_aba_ligada_na_navegacao(self) -> None:
        self.assertIn('[panelEq, "tab-eq", "title-eq"]', JS)
        self.assertIn("eq: panelEq", JS)
        self.assertIn('activeTab === "eq" && !podeVozVolume()', JS)


if __name__ == "__main__":
    unittest.main()
