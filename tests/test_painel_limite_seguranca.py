"""Testes estáticos do "Limite de segurança" da voz (v2.8.14): tirar o limite exige um diálogo de confirmação.

Só lê static/app.js e static/index.html.

    python -m unittest tests.test_painel_limite_seguranca -v
"""
from __future__ import annotations

import re
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
HTML = (RAIZ / "static" / "index.html").read_text(encoding="utf-8")
JS = (RAIZ / "static" / "app.js").read_text(encoding="utf-8")

AVISO = ("Limite de segurança DESLIGADO: a voz pode distorcer e danificar os amplificadores. "
         "Ele volta sozinho quando o Proclamare reinicia.")


def _funcao(nome: str) -> str:
    ini = JS.index(f"function {nome}(")
    return JS[ini:JS.index("\n  }\n", ini)]


def _funcao_const(nome: str) -> str:
    ini = JS.index(f"const {nome} =")
    return JS[ini:JS.index("\n", ini)]


def _dialogo() -> str:
    ini = HTML.index('<dialog id="limite-dialog"')
    return HTML[ini:HTML.index("</dialog>", ini)]


class TesteHtmlLimite(unittest.TestCase):
    def test_dialogo_com_textos_e_botoes(self) -> None:
        d = _dialogo()
        self.assertIn('aria-labelledby="limite-title"', d)
        self.assertIn('aria-describedby="limite-text"', d)
        for texto in (
            "Tirar o limite de segurança?",
            "Sem o limite, a voz pode sair alta demais e distorcer. Isso pode danificar os amplificadores e as caixas "
            "da loja. O limite volta sozinho quando o Proclamare reinicia.",
        ):
            self.assertIn(texto, d)
        self.assertRegex(d, r'<button type="button" class="btn btn--ghost" id="btn-limite-cancel">Cancelar</button>')
        self.assertRegex(d, r'id="btn-limite-confirm"')
        self.assertIn("btn--danger-solid", d)
        self.assertIn("<span>Sim, tirar o limite</span>", d)
        self.assertNotRegex(d, r"\bon[a-z]+=")
        self.assertNotRegex(d, r"\bstyle=")

    def test_switch_rotulo_e_hint(self) -> None:
        self.assertIn('<span class="switch__text">Limite de segurança</span>', HTML)
        self.assertIn(
            "Segura os picos da voz em \u22126 dB e corta os agudos fortes, para proteger as caixas e os amplificadores. "
            "Volta a ficar ligado sempre que o Proclamare reinicia.", HTML)
        self.assertNotIn("Limitador da voz", HTML)

    def test_avisos_vermelhos_nos_dois_lugares(self) -> None:
        self.assertRegex(HTML, r'class="vol-aviso vol-aviso--perigo" id="limitador-aviso"')
        self.assertRegex(HTML, r'class="vol-aviso vol-aviso--perigo" id="eq-limitador-off"[^>]*hidden>')
        ini = HTML.index('id="panel-eq"')
        painel = HTML[ini:HTML.index("COLUNA: MÚSICA", ini)]
        # no topo da aba: o aviso vem antes do primeiro controle
        self.assertLess(painel.index('id="eq-limitador-off"'), painel.index('id="eq-grave-range"'))
        self.assertNotIn("só funciona com o limitador", HTML)
        self.assertIn(AVISO, JS)

    def test_sem_inline_no_bloco_do_limite(self) -> None:
        ini = HTML.index('id="limitador-field"')
        bloco = HTML[ini:HTML.index('id="aviso-volume-field"', ini)]
        self.assertNotRegex(bloco, r"\bon[a-z]+=")
        self.assertNotRegex(bloco, r"\bstyle=")


class TesteJsLimite(unittest.TestCase):
    def test_desmarcar_nao_envia_nada(self) -> None:
        ini = JS.index('limitadorSwitch.addEventListener("change"')
        handler = JS[ini:JS.index("\n  });", ini)]
        ramo_off = handler[:handler.index("return;")]
        self.assertIn("if (!limitadorSwitch.checked)", ramo_off)
        self.assertIn("limitadorSwitch.checked = true;", ramo_off)
        self.assertIn("openLimiteDialog();", ramo_off)
        self.assertNotIn("vozAgendar", ramo_off)
        self.assertNotIn("postJSON", ramo_off)
        self.assertNotIn("confirmar_sem_limite", handler)

    def test_religar_envia_direto(self) -> None:
        self.assertIn("vozAgendar({ limitador: true })", JS)
        self.assertNotIn("vozAgendar({ limitador: false", JS)
        self.assertNotIn("limitador: b", JS)

    def test_confirmar_sem_limite_so_no_botao_de_confirmacao(self) -> None:
        self.assertEqual(1, JS.count("confirmar_sem_limite: true"))
        self.assertIn('btnLimiteConfirm.addEventListener("click", confirmarSemLimite)', JS)
        f = _funcao("confirmarSemLimite") if "function confirmarSemLimite(" in JS else JS[JS.index("async function confirmarSemLimite("):JS.index("\n  }\n", JS.index("async function confirmarSemLimite("))]
        self.assertIn("{ limitador: false, confirmar_sem_limite: true }", f)
        self.assertIn('postJSON("/api/voz", corpo', f)
        # POST próprio: espera a fila esvaziar e não passa por vozPend
        self.assertLess(f.index("limiteAguardarFila()"), f.index("postJSON"))
        self.assertNotIn("vozAgendar", f)
        self.assertIn("vozEnviando = corpo", f)

    def test_erros_voltam_o_switch_ao_confirmado(self) -> None:
        f = JS[JS.index("async function confirmarSemLimite("):]
        f = f[:f.index("\n  }\n")]
        for trecho in ("resp.status === 429", "resp.status === 403", "confirmacao_necessaria",
                       "limitadorSwitch.checked = voz.limitador"):
            self.assertIn(trecho, f)

    def test_falha_ambigua_nao_esconde_o_aviso_de_perigo(self) -> None:
        f = JS[JS.index("async function confirmarSemLimite("):]
        f = f[:f.index("\n  }\n")]
        self.assertIn("limiteRespostaAmbigua(resp)", f)
        catch = f[f.index("} catch (err)"):]
        self.assertIn("limiteMarcarIncerto()", catch)
        self.assertNotIn("limitadorSwitch.checked = voz.limitador", catch)
        ambigua = _funcao_const("limiteRespostaAmbigua")
        for status in ("400", "403", "429"):
            self.assertIn(status, ambigua)
        marcar = _funcao("limiteMarcarIncerto")
        self.assertIn("limiteIncerto = true", marcar)
        self.assertIn('scheduler.kick("voz")', marcar)
        # só o servidor confirma: vozAplicar limpa a marca; o aviso fica visível enquanto ela existir
        self.assertRegex(JS, r"voz\.limitador = v\.limitador;\s*if \(limiteIncerto && limiteReler\)[^\n]*\n\s*limiteIncerto = false;")
        u = _funcao("updateLimitador")
        self.assertIn("!limitadorSwitch.checked || confirmando", u)
        self.assertIn("Confirmando o estado do limite", JS)
        self.assertIn("voz.carregada && !limiteIncerto", JS)

    def test_religar_ambiguo_tambem_marca_incerto(self) -> None:
        self.assertRegex(JS, r'"limitador" in corpo[^\n]*\n\s*limitadorSwitch\.checked = voz\.limitador;\s*\n\s*limiteReligando = false;\s*\n\s*if \(limiteRespostaAmbigua\(resp\)\) limiteMarcarIncerto\(\);')

    def test_aviso_de_falhas_aparece_tambem_com_o_limite_desligado_e_eq_ativa(self) -> None:
        u = _funcao("updateLimitador")
        self.assertIn("const eqNeutra = !voz.eq_grave && !voz.eq_medio && !voz.eq_agudo && !voz.eq_reforco;", u)
        self.assertIn("const mostrar = n > 0 && (!desligado || !eqNeutra);", u)
        self.assertIn("a equalização não foi aplicada e a fala saiu como foi gerada", u)

    def test_casos_de_borda_da_revisao_final(self) -> None:
        # 401 = sessão expirada: recusa certa, não "incerto"; com a porta fechada nada marca incerto
        self.assertIn("![400, 401, 403, 429].includes(resp.status)", JS)
        self.assertRegex(_funcao("limiteMarcarIncerto"), r"if \(authLocked\) return;")
        # descartar o religar pendente para confirmar o desligar também desfaz o "Confirmando…"
        self.assertRegex(_funcao("confirmarSemLimite"), r"delete vozPend\.limitador;[^\n]*\n\s*limiteReligando = false;")

    def test_incerto_nao_fica_preso(self) -> None:
        limpar = _funcao("limiteLimparIncerto")
        self.assertIn("limiteIncerto = false", limpar)
        self.assertIn("updateLimitador()", limpar)
        # GET sem `limitador` por falta de capacidade (vozAplicar) e perfil sem acesso (vozCarregar)
        self.assertRegex(JS, r"else if \(limiteIncerto && typeof v\.limitador !== \"boolean\" && !podeVozVolume\(\)\) \{\s*limiteLimparIncerto\(\);")
        self.assertIn('if (limiteIncerto && !authLocked && (!pode("voz") || !podeVozVolume())) limiteLimparIncerto();', JS)
        # porta fechada / logout
        for nome in ("stopAll", "pararMenosTocador"):
            self.assertRegex(_funcao(nome), r"authLocked = true;\s*(tocadorSobrevivendo = true;\s*)?limiteLimparIncerto\(\);|authLocked = true;\s*limiteLimparIncerto\(\);")
        self.assertRegex(_funcao("iniciarTocadorSemLogin"), r"authLocked = true;\s*limiteLimparIncerto\(\);")

    def test_releitura_com_backoff_durante_o_incerto(self) -> None:
        self.assertIn("const VOZ_RETRY_MAX_MS = 60000;", JS)
        f = _funcao("vozFalhaLeitura")
        self.assertIn("Math.min(VOZ_RETRY_MS * 2 ** vozRetryN, VOZ_RETRY_MAX_MS)", f)
        self.assertIn("if (limiteIncerto) vozRetryN++;", f)
        self.assertRegex(JS, r"limiteIncerto = false; // o servidor confirmou o estado real\s*limiteReligando = false;\s*vozRetryN = 0;")

    def test_switch_desmarcado_no_incerto_e_religar_envia(self) -> None:
        u = _funcao("updateLimitador")
        self.assertIn('if (limiteIncerto && !vozCampoPendente("limitador")) limitadorSwitch.checked = false;', u)
        self.assertIn("const msg = confirmando ? LIMITE_INCERTO_MSG : LIMITE_OFF_MSG;", u)
        self.assertIn('if (limiteIncerto || voz.limitador !== true || vozCampoPendente("limitador")) {', JS)

    def test_religar_pendente_mantem_o_aviso_confirmando(self) -> None:
        u = _funcao("updateLimitador")
        self.assertIn("const confirmando = limiteIncerto || limiteReligando;", u)
        self.assertIn("const perigo = !limitadorSwitch.checked || confirmando;", u)
        self.assertIn('{ limiteReligando = true; vozAgendar({ limitador: true }); }', JS)
        self.assertRegex(JS, r"limiteReligando = false;\s*vozRetryN = 0;\s*if \(limitadorSwitch")   # só o vozAplicar com limitador booleano limpa
        self.assertRegex(JS, r"limitadorSwitch\.checked = voz\.limitador;\s*limiteReligando = false;")   # recusa/falha tratada

    def test_segunda_releitura_atrasada_depois_do_incerto_ambiguo(self) -> None:
        self.assertIn("const LIMITE_RELER_MS = 10000;", JS)
        self.assertIn("limiteReler = true;", _funcao("limiteMarcarIncerto"))
        self.assertIn("if (limiteIncerto && limiteReler) { limiteReler = false; setTimeout(() => scheduler.kick(\"voz\"), LIMITE_RELER_MS); }", JS)
        self.assertIn("  const LIMITE_INCERTO_MSG", JS)

    def test_dialogo_foco_esc_e_fechar(self) -> None:
        self.assertIn("limiteDialog.showModal();", JS)
        self.assertIn("btnLimiteCancel.focus();", JS)
        self.assertIn('limiteDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeLimiteDialog(); });', JS)
        self.assertIn("onBackdropClick(limiteDialog, closeLimiteDialog);", JS)
        self.assertIn('btnLimiteCancel.addEventListener("click", closeLimiteDialog);', JS)
        self.assertIn('limiteDialog.addEventListener("close", () => { if (!limitadorSwitch.disabled) limitadorSwitch.focus(); });', JS)
        self.assertRegex(JS, r"\[settingsDialog, msgsDialog, powerDialog, limiteDialog,")

    def test_eqhabilitar_nao_depende_do_limitador(self) -> None:
        f = _funcao("eqHabilitar")
        self.assertNotIn("limitador", f.lower())
        self.assertIn("voz.carregada && podeVozVolume()", f)

    def test_sem_innerhtml_nem_eval(self) -> None:
        ini = JS.index("const LIMITE_OFF_MSG")
        bloco = JS[ini:JS.index("updateLimitador();", JS.index("limiteDialog.addEventListener"))]
        for proibido in ("innerHTML", "insertAdjacentHTML", "eval(", "outerHTML"):
            self.assertNotIn(proibido, bloco)
        self.assertNotRegex(_dialogo(), r"<script")


if __name__ == "__main__":
    unittest.main()
