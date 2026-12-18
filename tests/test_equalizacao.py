"""
Testes da v2.8.13 "Equalização da voz (só ADM)": grave (low-shelf 150 Hz), médio (peaking 1 kHz), agudo (high-shelf 3,5 kHz) e
reforço (ganho linear) na FALA dos anúncios, ANTES do passa-baixa e do limitador (que segue por último, com o mesmo teto).

  * DSP (`som/limitador.py`, puro): resposta em frequência com senos sintéticos, plano = idêntico ao de antes, teto com tudo no
    máximo, reforço, taxa baixa ignora a EQ, EQ torta = ValueError, estéreo/WAV.
  * Fluxo: v2.8.14: limite desligado + EQ neutra = original, + EQ = EQ sem teto; os DOIS caminhos (legado e saída fixada) passam a EQ da loja ao limitador.
  * API: ADM grava as quatro (parcial também), gerente/funcionário 403 sem gravar, valores tortos 400, GET devolve, auditoria só
    números, leitura torta cai no padrão.
NUNCA há som real (fakes do BaseLimitador / pygame falso do BaseSom).

    python -m unittest tests.test_equalizacao -v
"""

from __future__ import annotations

import inspect
import math
import random
import sys
import tempfile
import unittest
from array import array
from pathlib import Path
from typing import Any
from unittest import mock

RAIZ = Path(__file__).resolve().parent.parent
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

import server  # noqa: E402
from som import limitador as lim  # noqa: E402
from tests import test_limitador as tl  # noqa: E402
from tests import test_permissoes as tpm  # noqa: E402

E = lim.Equalizacao
TETO = tl.TETO
TAXA = 44100


def ganho_db(freq: float, eq: Any, amplitude: float = 0.04) -> float:
    """Ganho (dB) da EQ em `freq`: RMS da saída com `eq` contra a saída SEM eq (isola o passa-baixa e o limitador)."""
    x = tl.seno(freq, amplitude, TAXA, 0.6)
    return tl.db(tl.rms_final(lim.processar_mono(x, TAXA, eq)), tl.rms_final(lim.processar_mono(x, TAXA)))


def processar_de_antes(amostras: array, taxa: int) -> array:
    """Cópia fiel do laço da v2.8.8-v2.8.12 (passa-baixa + limitador, sem EQ): a referência do "idêntico ao de hoje"."""
    teto = lim.LIMITADOR_TETO * 32767.0
    k = 1.0 - math.exp(-1.0 / (lim.LIMITADOR_LIBERACAO_S * taxa))
    b0, b1, a1, a2 = lim._coeficientes(taxa)
    x1 = x2 = y1 = y2 = 0.0
    g = 1.0
    saida = array("h")
    for xi in amostras:
        y = b0 * (xi + x2) + b1 * x1 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, xi, y1, y
        av = abs(y)
        if g < 1.0:
            g += (1.0 - g) * k
        if av * g > teto:
            g = teto / av
        saida.append(int(y * g))
    return saida


def fala_sintetica(segundos: float = 0.5, amplitude: float = 0.04, taxa: int = TAXA) -> array:
    """Mistura de tons de fala (200 Hz a 3 kHz) com envelope: abaixo do teto mesmo com reforço de +6 dB."""
    n = int(segundos * taxa)
    return array("h", [int(amplitude * 32767 * (0.5 * math.sin(2 * math.pi * 200 * i / taxa)
                                                + 0.3 * math.sin(2 * math.pi * 1000 * i / taxa)
                                                + 0.2 * math.sin(2 * math.pi * 3000 * i / taxa))
                           * (0.6 + 0.4 * math.sin(2 * math.pi * 4 * i / taxa))) for i in range(n)])


class TestDspEq(unittest.TestCase):
    def test_grave_mais_12_sobe_o_grave_e_quase_nao_mexe_em_3k(self) -> None:
        self.assertGreater(ganho_db(60, E(12, 0, 0, 0)), 10.0)
        self.assertGreater(ganho_db(150, E(12, 0, 0, 0)), 4.5)   # na frequência de corte o shelf dá ~metade do ganho
        self.assertLess(abs(ganho_db(3000, E(12, 0, 0, 0))), 0.7)

    def test_grave_menos_12_corta_o_grave(self) -> None:
        self.assertLess(ganho_db(60, E(-12, 0, 0, 0)), -10.0)
        self.assertLess(abs(ganho_db(3000, E(-12, 0, 0, 0))), 0.7)

    def test_agudo_menos_12_corta_5k_e_deixa_o_grave(self) -> None:
        self.assertLess(ganho_db(5000, E(0, 0, -12, 0)), -8.0)
        self.assertLess(abs(ganho_db(200, E(0, 0, -12, 0))), 0.5)

    def test_agudo_mais_12_sobe_5k(self) -> None:
        self.assertGreater(ganho_db(5000, E(0, 0, 12, 0), amplitude=0.02), 8.0)

    def test_medio_mais_6_em_1k(self) -> None:
        self.assertAlmostEqual(ganho_db(1000, E(0, 6, 0, 0)), 6.0, delta=0.5)
        self.assertLess(abs(ganho_db(100, E(0, 6, 0, 0))), 0.7)   # longe do centro quase não mexe
        self.assertAlmostEqual(ganho_db(1000, E(0, -6, 0, 0)), -6.0, delta=0.5)

    def test_reforco_e_ganho_linear(self) -> None:
        for db_ in (3, 6, 12):
            with self.subTest(db=db_):
                self.assertAlmostEqual(ganho_db(1000, E(0, 0, 0, db_), amplitude=0.02), db_, delta=0.05)

    def test_plano_e_identico_ao_de_antes_byte_a_byte(self) -> None:
        rnd = random.Random(7)
        x = array("h", [int(30000 * math.sin(i * 0.07) * rnd.random()) for i in range(30000)])   # estoura o teto: exercita o limitador
        esperado = processar_de_antes(x, TAXA)
        for eq in (None, E(), E(0, 0, 0, 0)):
            with self.subTest(eq=eq):
                self.assertEqual(lim.processar_mono(x, TAXA, eq).tobytes(), esperado.tobytes())
        self.assertEqual(lim.processar_mono(x, TAXA).tobytes(), esperado.tobytes())

    def test_plano_via_pcm_e_wav_tambem_identico(self) -> None:
        x = tl.seno(1000, 0.9, 22050, 0.3)
        with tempfile.TemporaryDirectory() as d:
            a, b = Path(d) / "a.wav", Path(d) / "b.wav"
            lim.limitar_pcm16(x.tobytes(), 22050, 1, a)
            lim.limitar_pcm16(x.tobytes(), 22050, 1, b, E())
            self.assertEqual(a.read_bytes(), b.read_bytes())

    def test_tudo_no_maximo_nunca_passa_do_teto_nem_do_int16(self) -> None:
        rnd = random.Random(3)
        fontes = {
            "ruido": array("h", [rnd.randint(-32768, 32767) for _ in range(40000)]),
            "quadrada": array("h", [32767 if (i // 50) % 2 else -32768 for i in range(40000)]),
            "grave": tl.seno(80, 1.0, TAXA, 0.5),
            "agudo": tl.seno(4000, 1.0, TAXA, 0.5),
            "fala": fala_sintetica(0.5, 0.9),
        }
        for nome, x in fontes.items():
            for eq in (E(12, 12, 12, 12), E(-12, 12, 12, 12), E(12, 12, -12, 12), E(0, 0, 0, 12)):
                with self.subTest(fonte=nome, eq=eq):
                    y = lim.processar_mono(x, TAXA, eq)
                    self.assertEqual(len(y), len(x))
                    self.assertLessEqual(max(y), TETO)
                    self.assertGreaterEqual(min(y), -TETO)

    def test_reforco_aumenta_o_rms_da_fala_abaixo_do_teto(self) -> None:
        x = fala_sintetica()
        sem = lim.processar_mono(x, TAXA)
        com = lim.processar_mono(x, TAXA, E(0, 0, 0, 6))
        self.assertGreater(tl.rms_final(com), tl.rms_final(sem) * 1.9)   # +6 dB = x2
        self.assertLessEqual(max(com), TETO)

    def test_reforco_alto_e_seguro_segurado_pelo_limitador(self) -> None:
        x = fala_sintetica(0.5, 0.4)
        y = lim.processar_mono(x, TAXA, E(0, 0, 0, 12))
        self.assertLessEqual(max(y), TETO)
        self.assertGreaterEqual(min(y), -TETO)

    def test_taxa_baixa_ignora_a_eq(self) -> None:
        x = tl.seno(1000, 0.4, 8000, 0.3)
        self.assertEqual(lim.processar_mono(x, 8000, E(12, 12, 12, 12)).tobytes(), lim.processar_mono(x, 8000).tobytes())
        self.assertGreater(max(lim.processar_mono(x, 8000, E(12, 12, 12, 12))), 0)
        self.assertLessEqual(max(lim.processar_mono(tl.seno(1000, 0.9, 8000, 0.3), 8000, E(12, 12, 12, 12))), TETO)

    def test_vazio_e_um_ponto(self) -> None:
        self.assertEqual(len(lim.processar_mono(array("h"), TAXA, E(12, 12, 12, 12))), 0)
        self.assertEqual(len(lim.processar_mono(array("h", [1000]), TAXA, E(12, 12, 12, 12))), 1)

    def test_eq_torta_e_valueerror(self) -> None:
        x = tl.seno(1000, 0.1, TAXA, 0.05)
        for ruim in (E(13, 0, 0, 0), E(0, -13, 0, 0), E(0, 0, 13, 0), E(0, 0, 0, 13), E(0, 0, 0, -1), E(True, 0, 0, 0),
                     E(1.0, 0, 0, 0), E("1", 0, 0, 0), (1, 2, 3), (0, 0, 0)):
            with self.subTest(eq=ruim), self.assertRaises(ValueError):
                lim.processar_mono(x, TAXA, ruim)

    def test_eq_nao_iteravel_e_valueerror(self) -> None:
        x = tl.seno(1000, 0.1, TAXA, 0.05)
        for ruim in (5, object()):
            with self.subTest(eq=ruim), self.assertRaises(ValueError):
                lim.processar_mono(x, TAXA, ruim)

    def test_estereo_diferente_processa_cada_canal_com_a_eq(self) -> None:
        esq, dir_ = tl.seno(300, 0.05, 22050, 0.3), tl.seno(2000, 0.05, 22050, 0.3)
        eq = E(6, 0, -6, 3)
        with tempfile.TemporaryDirectory() as d:
            destino = Path(d) / "e.wav"
            lim.limitar_pcm16(tl.intercalar(esq, dir_), 22050, 2, destino, eq)
            _, _, dados = tl.ler_wav(destino)
        self.assertEqual(list(dados[0::2]), list(lim.processar_mono(esq, 22050, eq)))
        self.assertEqual(list(dados[1::2]), list(lim.processar_mono(dir_, 22050, eq)))

    def test_limitar_wav_aplica_a_eq(self) -> None:
        x = tl.seno(100, 0.05, 22050, 0.3)
        with tempfile.TemporaryDirectory() as d:
            origem = Path(d) / "o.wav"
            lim.limitar_pcm16(x.tobytes(), 22050, 1, origem)
            lim.limitar_wav(origem, origem, E(12, 0, 0, 0))
            _, _, dados = tl.ler_wav(origem)
        self.assertEqual(list(dados), list(lim.processar_mono(lim.processar_mono(x, 22050), 22050, E(12, 0, 0, 0))))


class TestConfigEq(unittest.TestCase):
    def test_padrao_zero(self) -> None:
        for c in server.CAMPOS_EQ:
            self.assertEqual(server.VOZ_LOJA_PADRAO[c], 0)

    def test_leitura_torta_cai_no_padrao_campo_a_campo(self) -> None:
        bruto = {"eq_grave": 13, "eq_medio": True, "eq_agudo": 3.0, "eq_reforco": -1}
        with mock.patch.object(server, "load_config", lambda: {"voz_loja": {**bruto, "aviso_som_v": 2}}):
            v = server.voz_loja()
        self.assertEqual([v[c] for c in server.CAMPOS_EQ], [0, 0, 0, 0])
        ok = {"eq_grave": -12, "eq_medio": 12, "eq_agudo": "5", "eq_reforco": 12}
        with mock.patch.object(server, "load_config", lambda: {"voz_loja": {**ok, "aviso_som_v": 2}}):
            v = server.voz_loja()
        self.assertEqual([v[c] for c in server.CAMPOS_EQ], [-12, 12, 0, 12])

    def test_validacao_de_campo(self) -> None:
        for campo in ("eq_grave", "eq_medio", "eq_agudo"):
            for bom in (-12, 0, 12):
                self.assertTrue(server._voz_loja_campo_ok(campo, bom))
            for ruim in (-13, 13, True, False, 1.0, "1", None, [1]):
                self.assertFalse(server._voz_loja_campo_ok(campo, ruim), (campo, ruim))
        for bom in (0, 6, 12):
            self.assertTrue(server._voz_loja_campo_ok("eq_reforco", bom))
        for ruim in (-1, 13, True, 1.5, "3", None):
            self.assertFalse(server._voz_loja_campo_ok("eq_reforco", ruim), ruim)

    def test_capacidade_e_voz_volume(self) -> None:
        for c in server.CAMPOS_EQ:
            self.assertEqual(server.CAPACIDADE_DO_VOLUME[c], "voz_volume")
            self.assertIn(c, server.CAMPOS_COM_CAPACIDADE)


class TestRotaEq(tpm.BasePermissoes):
    EQ = {"eq_grave": 5, "eq_medio": -3, "eq_agudo": 12, "eq_reforco": 4}

    def voz(self, perfil: str, corpo: dict, local: bool = False) -> Any:
        tok = (self.local if local else self.rede)[perfil]
        return self.chamar("POST", "/api/voz", tok, local=local, corpo=corpo)

    def test_get_padrao_devolve_as_quatro(self) -> None:
        j = self.chamar("GET", "/api/voz", self.rede["adm"], local=False).get_json()["voz_loja"]
        self.assertEqual([j[c] for c in server.CAMPOS_EQ], [0, 0, 0, 0])

    def test_adm_grava_as_quatro_e_o_get_devolve(self) -> None:
        for local in (False, True):
            r = self.voz("adm", self.EQ, local=local)
            self.assertEqual(r.status_code, 200, r.get_data(as_text=True))
            for c, v in self.EQ.items():
                self.assertEqual(r.get_json()["voz_loja"][c], v)
            j = self.chamar("GET", "/api/voz", self.rede["adm"], local=False).get_json()["voz_loja"]
            self.assertEqual({c: j[c] for c in self.EQ}, self.EQ)
            self.voz("adm", {c: 0 for c in self.EQ}, local=local)

    def test_parcial_preserva_o_resto(self) -> None:
        self.voz("adm", self.EQ)
        r = self.voz("adm", {"eq_medio": 7})
        self.assertEqual(r.status_code, 200)
        v = server.voz_loja()
        self.assertEqual((v["eq_grave"], v["eq_medio"], v["eq_agudo"], v["eq_reforco"]), (5, 7, 12, 4))
        self.voz("adm", {"velocidade": 3})   # outra gravação não zera a EQ
        self.assertEqual(server.voz_loja()["eq_agudo"], 12)
        self.assertEqual(self.voz("adm", {"limitador": False, "confirmar_sem_limite": True}).status_code, 200)
        self.assertEqual(server.voz_loja()["eq_reforco"], 4)   # desligar o limitador não apaga a EQ

    def test_gerente_e_funcionario_403_e_nada_e_gravado(self) -> None:
        for perfil in ("gerente", "funcionario"):
            for local in (False, True):
                with self.subTest(perfil=perfil, local=local):
                    r = self.voz(perfil, {**self.EQ, "velocidade": 7}, local=local)
                    self.assertEqual(r.status_code, 403)
                    self.assertEqual(r.get_json()["codigo"], "sem_permissao")
                    v = server.voz_loja()
                    self.assertEqual([v[c] for c in server.CAMPOS_EQ] + [v["velocidade"], v["definida"]], [0, 0, 0, 0, 0, False])

    def test_gerente_com_uma_so_chave_de_eq_tambem_403(self) -> None:
        for c in server.CAMPOS_EQ:
            self.assertEqual(self.voz("gerente", {c: 1}).status_code, 403, c)

    def test_valores_tortos_400_com_campo(self) -> None:
        tortos = {"eq_grave": (13, -13, True, 1.5, "3", None, [1]), "eq_medio": (13, -13, False, 0.0, "x"),
                  "eq_agudo": (99, -99, True, 2.5, ""), "eq_reforco": (-1, 13, True, 3.0, "6", None)}
        for campo, valores in tortos.items():
            for ruim in valores:
                with self.subTest(campo=campo, valor=ruim):
                    r = self.voz("adm", {campo: ruim})
                    self.assertEqual(r.status_code, 400, r.get_data(as_text=True))
                    self.assertEqual(r.get_json()["campo"], campo)
        self.assertFalse(server.voz_loja()["definida"])

    def test_400_vem_antes_do_403(self) -> None:
        self.assertEqual(self.voz("gerente", {"eq_grave": 99}).status_code, 400)

    def test_chave_desconhecida_continua_400(self) -> None:
        r = self.voz("adm", {"eq_graves": 1})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.get_json()["error"], "Campo desconhecido.")

    def test_auditoria_so_numeros(self) -> None:
        with self.assertLogs(server.auditoria.name, level="INFO") as cap:
            self.voz("adm", self.EQ)
        linha = next(x for x in cap.output if "acao=voz_salvar" in x)
        for c, v in self.EQ.items():
            self.assertIn(f"{c}={v}", linha)
        self.assertNotIn("ana.adm", linha)

    def test_gerente_segue_mudando_as_outras_chaves(self) -> None:
        self.voz("adm", self.EQ)
        self.assertEqual(self.voz("gerente", {"velocidade": 7}).status_code, 200)
        self.assertEqual(server.voz_loja()["eq_grave"], 5)


class TestEqNosCaminhos(tl.BaseLimitador):
    """Os DOIS caminhos (legado e saída fixada) leem `voz_loja()` UMA vez e passam a EQ ao limitador; desligado = sem EQ."""

    EQ = {"eq_grave": 3, "eq_medio": -2, "eq_agudo": -6, "eq_reforco": 5}
    ESPERADA = E(3, -2, -6, 5)

    def setUp(self) -> None:
        super().setUp()
        self.eqs: list[Any] = []
        for nome in ("limitar_pcm16", "limitar_wav"):
            original = getattr(lim, nome)

            def espia(*args: Any, _o=original, **kw: Any) -> Path:
                self.eqs.append(inspect.signature(_o).bind(*args, **kw).arguments.get("eq"))
                return _o(*args, **kw)

            p = mock.patch.object(server.som_limitador, nome, espia)
            p.start()
            self.addCleanup(p.stop)

    def test_legado_online(self) -> None:
        self.internet = True
        self.voz(motor="online", aviso="nenhum", **self.EQ)
        self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [self.ESPERADA])

    def test_legado_offline(self) -> None:
        self.voz(motor="offline", aviso="nenhum", **self.EQ)
        self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [self.ESPERADA])

    def test_padrao_passa_eq_neutra(self) -> None:
        self.voz(motor="offline", aviso="nenhum")
        self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [E(0, 0, 0, 0)])

    def test_limite_desligado_com_eq_neutra_toca_o_original_nos_dois_legados(self) -> None:
        for motor in ("online", "offline"):
            with self.subTest(motor=motor):
                self.internet = motor == "online"
                self.voz(motor=motor, aviso="nenhum", limitador=False)
                self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [])
        self.assertEqual(self.pcm_pedidos, [])   # nem decodifica nem sintetiza em WAV

    def test_limite_desligado_com_eq_ainda_aplica_a_eq_nos_dois_legados(self) -> None:
        """v2.8.14: a EQ deixou de depender do limite de segurança (só perde o passa-baixa e o teto)."""
        for motor in ("online", "offline"):
            with self.subTest(motor=motor):
                self.internet = motor == "online"
                self.voz(motor=motor, aviso="nenhum", limitador=False, **self.EQ)
                self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [self.ESPERADA, self.ESPERADA])

    def test_fala_original_toca_se_o_processamento_falha(self) -> None:
        self.internet = True
        self.voz(motor="online", aviso="nenhum", **self.EQ)
        with mock.patch.object(server.som_limitador, "limitar_pcm16", side_effect=ValueError("x")), \
                self.assertLogs(server.log.name, "WARNING"):
            r = self.anunciar()
        self.assertEqual(r.status_code, 200)
        (tipo, nome, _volume, _pico), = self.tocadas
        self.assertEqual(nome, "anuncio_online.mp3")

    def test_eq_vem_de_uma_unica_leitura_da_voz(self) -> None:
        self.internet = True
        self.voz(motor="online", aviso="nenhum", **self.EQ)
        leituras = []
        original = server.voz_loja
        with mock.patch.object(server, "voz_loja", lambda: (leituras.append(1), original())[1]):
            self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(len(leituras), 2)   # a da rota (motor/voz) + UMA no _anunciar (volumes, limitador e EQ juntos), como antes


class TestEqSaidaFixada(tl.BaseLimitador):
    def setUp(self) -> None:
        super().setUp()
        self.configurar()
        p = mock.patch.object(server.SOM.motor, "ler_pcm", lambda caminho: (self.pcm_fala, 22050, -16, 2))
        p.start()
        self.addCleanup(p.stop)
        self.eqs: list[Any] = []
        for nome in ("limitar_pcm16", "limitar_wav"):
            original = getattr(lim, nome)

            def espia(*args: Any, _o=original, **kw: Any) -> Path:
                self.eqs.append(inspect.signature(_o).bind(*args, **kw).arguments.get("eq"))
                return _o(*args, **kw)

            q = mock.patch.object(server.som_limitador, nome, espia)
            q.start()
            self.addCleanup(q.stop)

    def test_online_fixada(self) -> None:
        self.internet = True
        self.voz(motor="online", aviso="nenhum", **TestEqNosCaminhos.EQ)
        self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [TestEqNosCaminhos.ESPERADA])

    def test_offline_fixada(self) -> None:
        self.voz(aviso="nenhum", **TestEqNosCaminhos.EQ)
        self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [TestEqNosCaminhos.ESPERADA])

    def test_desligado_com_eq_neutra_toca_o_original(self) -> None:
        for motor, net in (("online", True), ("offline", False)):
            with self.subTest(motor=motor):
                self.internet = net
                self.voz(motor=motor, aviso="nenhum", limitador=False)
                self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [])

    def test_desligado_com_eq_aplica_a_eq_sem_teto(self) -> None:
        for motor, net in (("online", True), ("offline", False)):
            with self.subTest(motor=motor):
                self.internet = net
                self.voz(motor=motor, aviso="nenhum", limitador=False, **TestEqNosCaminhos.EQ)
                self.assertEqual(self.anunciar().status_code, 200)
        self.assertEqual(self.eqs, [TestEqNosCaminhos.ESPERADA, TestEqNosCaminhos.ESPERADA])


if __name__ == "__main__":
    unittest.main()
