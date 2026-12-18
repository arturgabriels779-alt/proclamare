"""
Testes da v2.8.14 "Limite de segurança com confirmação" (pedido do Artur, 18/12/2026).

  * Estado em MEMÓRIA: começa ligado mesmo com `limitador:false` no config antigo; nunca é gravado no config; "reinício" volta a ligado.
  * POST /api/voz: desligar exige `confirmar_sem_limite: true` no mesmo corpo (400 `confirmacao_necessaria`, nada muda); religar não
    pede; `confirmar_sem_limite` inválido/sozinho = 400; gerente/funcionário = 403; auditoria.
  * DSP: com teto = como antes; sem teto = só EQ + reforço (sem passa-baixa, sem limitador de pico), nunca estoura o int16;
    desligado + EQ neutra = fala original, sem decodificar.
NUNCA há som real (registradores de tests/__init__.py).

    python -m unittest tests.test_limite_seguranca -v
"""
from __future__ import annotations

import json
import math
import sys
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

CONFIRMA = {"limitador": False, "confirmar_sem_limite": True}


def config_gravado() -> dict:
    return json.loads(server.CONFIG_PATH.read_text(encoding="utf-8")) if server.CONFIG_PATH.exists() else {}


class TestRotaLimite(tpm.BasePermissoes):
    def voz(self, perfil: str, corpo: dict, local: bool = False) -> Any:
        tok = (self.local if local else self.rede)[perfil]
        return self.chamar("POST", "/api/voz", tok, local=local, corpo=corpo)

    def get_limite(self) -> bool:
        return self.chamar("GET", "/api/voz", self.rede["adm"], local=False).get_json()["voz_loja"]["limitador"]

    def test_comeca_ligado_mesmo_com_config_antigo_desligado(self) -> None:
        cfg = server.load_config()
        cfg["voz_loja"] = {"limitador": False, "voz_volume": 40, "aviso_som_v": 2}
        server.save_config(cfg)
        server.iniciar_limite_seguranca()   # um início novo do Proclamare
        self.assertIs(server.voz_loja()["limitador"], True)
        self.assertIs(self.get_limite(), True)
        self.assertEqual(server.voz_loja()["voz_volume"], 40)

    def test_desligar_sem_confirmacao_400_e_nada_muda(self) -> None:
        for corpo in ({"limitador": False, "velocidade": 7}, {"limitador": False, "confirmar_sem_limite": False}):
            with self.subTest(corpo=corpo):
                r = self.voz("adm", corpo)
                self.assertEqual(r.status_code, 400)
                if "confirmar_sem_limite" not in corpo:
                    self.assertEqual(r.get_json(), {"erro": "confirmacao_necessaria", "campo": "limitador"})
                else:
                    self.assertEqual(r.get_json()["campo"], "confirmar_sem_limite")
                self.assertIs(server.voz_loja()["limitador"], True)
                self.assertEqual(server.voz_loja()["velocidade"], 0)
                self.assertFalse(server.voz_loja()["definida"])

    def test_com_confirmacao_desliga_nao_grava_no_config_e_get_mostra_false(self) -> None:
        r = self.voz("adm", {**CONFIRMA, "velocidade": 7})
        self.assertEqual(r.status_code, 200, r.get_data(as_text=True))
        self.assertIs(r.get_json()["voz_loja"]["limitador"], False)
        self.assertIs(self.get_limite(), False)
        voz_gravada = config_gravado()["voz_loja"]
        self.assertEqual(voz_gravada["velocidade"], 7)
        self.assertNotIn("limitador", voz_gravada)
        self.assertNotIn("confirmar_sem_limite", voz_gravada)

    def test_so_o_limite_no_corpo_nao_cria_config(self) -> None:
        self.assertEqual(self.voz("adm", CONFIRMA).status_code, 200)
        self.assertNotIn("voz_loja", config_gravado())
        self.assertIs(self.get_limite(), False)

    def test_religar_sem_confirmacao_e_reinicio_volta_ligado(self) -> None:
        self.voz("adm", CONFIRMA)
        r = self.voz("adm", {"limitador": True})
        self.assertEqual(r.status_code, 200)
        self.assertIs(self.get_limite(), True)
        self.voz("adm", CONFIRMA)
        self.assertIs(self.get_limite(), False)
        server.iniciar_limite_seguranca()   # reinício
        self.assertIs(self.get_limite(), True)

    def test_confirmar_sem_limite_invalido(self) -> None:
        invalidos = ({"confirmar_sem_limite": True}, {"confirmar_sem_limite": False},
                     {"limitador": True, "confirmar_sem_limite": True},
                     {"limitador": False, "confirmar_sem_limite": 1}, {"limitador": False, "confirmar_sem_limite": "true"},
                     {"limitador": False, "confirmar_sem_limite": None}, {"velocidade": 3, "confirmar_sem_limite": True})
        for corpo in invalidos:
            with self.subTest(corpo=corpo):
                r = self.voz("adm", corpo)
                self.assertEqual(r.status_code, 400, r.get_data(as_text=True))
                self.assertEqual(r.get_json()["campo"], "confirmar_sem_limite")
                self.assertIs(server.voz_loja()["limitador"], True)
                self.assertEqual(server.voz_loja()["velocidade"], 0)

    def test_gerente_e_funcionario_403_e_nada_muda(self) -> None:
        for perfil in ("gerente", "funcionario"):
            for local in (False, True):
                with self.subTest(perfil=perfil, local=local):
                    r = self.voz(perfil, {**CONFIRMA, "velocidade": 7}, local=local)
                    self.assertEqual(r.status_code, 403)
                    v = server.voz_loja()
                    self.assertEqual((v["limitador"], v["velocidade"], v["definida"]), (True, 0, False))
        self.voz("adm", CONFIRMA)
        r = self.voz("gerente", {"limitador": True})   # nem religar
        self.assertEqual(r.status_code, 403)
        self.assertIs(server.voz_loja()["limitador"], False)

    def test_auditoria_so_quando_muda_e_sem_dado_sensivel(self) -> None:
        with self.assertLogs(server.auditoria.name, level="INFO") as cap:
            self.voz("adm", CONFIRMA)
            self.voz("adm", CONFIRMA)   # já desligado: sem nova linha de mudança
            self.voz("adm", {"limitador": True})
        texto = "\n".join(cap.output)
        self.assertEqual(texto.count("acao=limite_seguranca_desligado"), 1)
        self.assertEqual(texto.count("acao=limite_seguranca_religado"), 1)
        self.assertNotIn("ana.adm", texto)
        self.assertNotIn("confirmar", texto)


    def test_legado_limitador_some_ao_gravar_voz_loja(self) -> None:
        cfg = server.load_config()
        cfg["voz_loja"] = {"limitador": False, "voz_volume": 40, "aviso_som_v": 2}
        server.save_config(cfg)
        r = self.voz("adm", {"velocidade": 7})
        self.assertEqual(r.status_code, 200, r.get_data(as_text=True))
        self.assertNotIn("limitador", config_gravado()["voz_loja"])
        self.assertEqual(config_gravado()["voz_loja"]["velocidade"], 7)

    def test_legado_limitador_some_na_migracao_dos_volumes(self) -> None:
        cfg = server.load_config()
        cfg["voz_loja"] = {"limitador": False, "voz_volume": 90}   # sem o marcador: a migração roda
        server.save_config(cfg)
        server._migracao_proxima_tentativa = 0.0
        server.voz_loja()
        gravado = config_gravado()["voz_loja"]
        self.assertNotIn("limitador", gravado)
        self.assertEqual(gravado["voz_volume"], 50)

    def test_auditoria_da_transicao_sai_sob_o_config_lock(self) -> None:
        import threading
        sob_lock: list[bool] = []
        original = server.auditar

        def espiao(acao: str, **campos: Any) -> None:
            if acao.startswith("limite_seguranca_"):
                resultado: list[bool] = []
                t = threading.Thread(target=lambda: resultado.append(server._config_lock.acquire(blocking=False)))
                t.start()
                t.join()
                if resultado and resultado[0]:
                    server._config_lock.release()
                sob_lock.append(not resultado[0])   # outra thread não conseguiu pegar = o lock estava ocupado por nós
            original(acao, **campos)

        with mock.patch.object(server, "auditar", espiao):
            self.voz("adm", CONFIRMA)
            self.voz("adm", {"limitador": True})
        self.assertEqual(sob_lock, [True, True])


def pico(x: array) -> int:
    return max((abs(v) for v in x), default=0)


class TestLimpezaDeInicio(unittest.TestCase):
    def setUp(self) -> None:
        self._ant = server.CONFIG_PATH.read_bytes() if server.CONFIG_PATH.exists() else None
        self.addCleanup(self._restaurar)

    def _restaurar(self) -> None:
        if self._ant is None:
            server.CONFIG_PATH.unlink(missing_ok=True)
        else:
            server.CONFIG_PATH.write_bytes(self._ant)
        server.load_config()

    def test_remove_a_chave_legada_e_preserva_o_resto(self) -> None:
        cfg = server.load_config()
        cfg["voz_loja"] = {"limitador": False, "voz_volume": 40, "velocidade": 5, "aviso_som_v": 2}
        cfg["outra_chave"] = {"x": 1}
        server.save_config(cfg)
        self.assertTrue(server.limpar_limitador_legado())
        gravado = config_gravado()
        self.assertEqual(gravado["voz_loja"], {"voz_volume": 40, "velocidade": 5, "aviso_som_v": 2})
        self.assertEqual(gravado["outra_chave"], {"x": 1})

    def test_sem_a_chave_nao_regrava(self) -> None:
        cfg = server.load_config()
        cfg["voz_loja"] = {"voz_volume": 40, "aviso_som_v": 2}
        server.save_config(cfg)
        with mock.patch.object(server, "_gravar_config_atomico") as grava:
            self.assertFalse(server.limpar_limitador_legado())
        grava.assert_not_called()

    def test_config_ausente_ou_gravacao_falha_nao_levanta(self) -> None:
        server.CONFIG_PATH.unlink(missing_ok=True)
        server.load_config()
        self.assertFalse(server.limpar_limitador_legado())
        cfg = {"voz_loja": {"limitador": False}}
        with mock.patch.object(server, "load_config", return_value=cfg), \
                mock.patch.object(server, "_gravar_config_atomico", side_effect=OSError("disco")):
            self.assertFalse(server.limpar_limitador_legado())

    def test_main_chama_a_limpeza_depois_da_checagem_de_isolamento(self) -> None:
        import inspect
        fonte = inspect.getsource(server.main)
        self.assertLess(fonte.index("_recusa_sob_isolamento("), fonte.index("limpar_limitador_legado()"))
        # e só depois do bind: uma 2ª instância que falha ao escutar na porta não grava o config da ativa
        self.assertLess(fonte.index("servidor = criar()"), fonte.index("limpar_limitador_legado()"))


class TestNasceLigado(unittest.TestCase):
    """O patch de tests/__init__.py religa o limite antes de cada teste; aqui se prova o valor REAL de um início."""

    def test_ao_importar_o_servidor_o_limite_esta_ligado(self) -> None:
        import tests
        self.assertIs(tests.LIMITE_AO_IMPORTAR, True)

    def test_main_religa_o_limite_antes_de_subir(self) -> None:
        import inspect
        fonte = inspect.getsource(server.main)
        self.assertLess(fonte.index("iniciar_limite_seguranca()"), fonte.index("_recusa_sob_isolamento("))


class TestDsp(unittest.TestCase):
    def setUp(self) -> None:
        self.forte = tl.seno(1000, 0.9, 22050, 0.3)
        self.agudo = tl.seno(9000, 0.5, 22050, 0.3)

    def test_com_teto_continua_igual(self) -> None:
        eq = lim.Equalizacao(3, 0, 0, 6)
        self.assertEqual(lim.processar_mono(self.forte, 22050, eq), lim.processar_mono(self.forte, 22050, eq, True))
        self.assertLessEqual(pico(lim.processar_mono(self.forte, 22050, eq)), tl.TETO)

    def test_sem_teto_pico_passa_de_meio_mas_nunca_do_int16(self) -> None:
        for reforco in (6, 12):
            saida = lim.processar_mono(self.forte, 22050, lim.Equalizacao(0, 0, 0, reforco), com_teto=False)
            self.assertGreater(pico(saida), tl.TETO)
            self.assertLessEqual(pico(saida), 32767)
        cheio = array("h", [32767, -32768] * 500)
        saida = lim.processar_mono(cheio, 22050, lim.Equalizacao(12, 12, 12, 12), com_teto=False)
        self.assertLessEqual(max(saida), 32767)
        self.assertGreaterEqual(min(saida), -32767)
        self.assertEqual(len(saida), len(cheio))

    def test_sem_teto_nao_tem_passa_baixa(self) -> None:
        eq = lim.Equalizacao(0, 0, 0, 6)
        com = lim.processar_mono(self.agudo, 22050, eq)
        sem = lim.processar_mono(self.agudo, 22050, eq, com_teto=False)
        rms = lambda x: math.sqrt(sum(v * v for v in x[len(x) // 2:]) / (len(x) // 2))  # noqa: E731
        self.assertGreater(rms(sem), 1.5 * rms(com))   # os 9 kHz passam inteiros (+6 dB), sem o corte de 6 kHz

    def test_sem_teto_eq_neutra_devolve_o_mesmo_sinal(self) -> None:
        self.assertEqual(list(lim.processar_mono(self.forte, 22050, None, com_teto=False)), list(self.forte))

    def test_sem_teto_aplica_a_eq(self) -> None:
        base = lim.processar_mono(self.forte, 22050, None, com_teto=False)
        com_eq = lim.processar_mono(self.forte, 22050, lim.Equalizacao(0, 12, 0, 0), com_teto=False)
        self.assertGreater(pico(com_eq), pico(base))

    def test_taxa_abaixo_da_minima_sem_teto_copia_a_fala_e_ignora_eq_e_reforco(self) -> None:
        taxa = lim.LIMITADOR_TAXA_MIN - 1000
        fala = tl.seno(1000, 0.9, taxa, 0.1)
        eq = lim.Equalizacao(12, 12, 12, 12)
        self.assertEqual(list(lim.processar_mono(fala, taxa, eq, com_teto=False)), list(fala))
        self.assertEqual(list(lim.processar_mono(array("h"), taxa, eq, com_teto=False)), [])
        # o caminho COM teto também ignora EQ e reforço nessa taxa: só o teto de pico
        self.assertEqual(list(lim.processar_mono(fala, taxa, eq)), list(lim.processar_mono(fala, taxa, None)))

    def test_com_teto_invalido(self) -> None:
        with self.assertRaises(ValueError):
            lim.processar_mono(self.forte, 22050, None, com_teto=0)   # type: ignore[arg-type]

    def test_pcm16_e_wav_sem_teto(self) -> None:
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            destino = Path(d) / "a.wav"
            lim.limitar_pcm16(self.forte.tobytes(), 22050, 1, destino, lim.Equalizacao(0, 0, 0, 12), com_teto=False)
            self.assertGreater(pico(tl.ler_wav(destino)[2]), tl.TETO)
            lim.limitar_wav(destino, destino, lim.Equalizacao(0, 0, 0, 12), com_teto=False)
            self.assertLessEqual(pico(tl.ler_wav(destino)[2]), 32767)


class TestFluxo(tl.BaseLimitador):
    """Os caminhos do servidor: ligado = teto; desligado + EQ neutra = original; desligado + EQ = EQ sem teto."""

    EQ = {"eq_reforco": 12}

    def test_ligado_pico_no_teto(self) -> None:
        self.internet = True
        self.voz(motor="online", aviso="nenhum", **self.EQ)
        self.assertEqual(self.anunciar().status_code, 200)
        (_, _, _, p), = self.tocadas
        self.assertLessEqual(p, tl.TETO)

    def test_desligado_eq_neutra_original_sem_decodificar(self) -> None:
        self.internet = True
        self.voz(motor="online", aviso="nenhum", limitador=False)
        self.assertEqual(self.anunciar().status_code, 200)
        (_, nome, _, p), = self.tocadas
        self.assertEqual((nome, p), ("anuncio_online.mp3", None))
        self.assertEqual(self.pcm_pedidos, [])

    def test_desligado_com_eq_passa_do_teto_sem_estourar(self) -> None:
        self.internet = True
        self.voz(motor="online", aviso="nenhum", limitador=False, **self.EQ)
        self.assertEqual(self.anunciar().status_code, 200)
        (_, nome, _, p), = self.tocadas
        self.assertTrue(nome.endswith(".wav"))
        self.assertGreater(p, tl.TETO)
        self.assertLessEqual(p, 32767)

    def test_desligado_com_eq_offline_legado(self) -> None:
        self.voz(motor="offline", aviso="nenhum", limitador=False, **self.EQ)
        self.assertEqual(self.anunciar().status_code, 200)
        (_, nome, _, p), = self.tocadas
        self.assertTrue(nome.endswith(".wav"))
        self.assertGreater(p, tl.TETO)

    def test_falha_no_processamento_toca_a_original(self) -> None:
        self.internet = True
        self.voz(motor="online", aviso="nenhum", limitador=False, **self.EQ)
        with mock.patch.object(server.som_limitador, "limitar_pcm16", side_effect=ValueError("x")), \
                self.assertLogs(server.log.name, "WARNING"):
            self.assertEqual(self.anunciar().status_code, 200)
        (_, nome, _, _), = self.tocadas
        self.assertEqual(nome, "anuncio_online.mp3")

    def test_plano_da_fala(self) -> None:
        base = {**server.VOZ_LOJA_PADRAO}
        self.assertEqual(server._plano_da_fala(base)[0::2], (True, True))
        self.assertEqual(server._plano_da_fala({**base, "limitador": False})[0::2], (False, False))
        self.assertEqual(server._plano_da_fala({**base, "limitador": False, "eq_agudo": 3})[0::2], (True, False))


if __name__ == "__main__":
    unittest.main()
