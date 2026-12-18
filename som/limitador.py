"""
Limitador da voz (v2.8.8): processamento da FALA dos anúncios, em Python puro (sem dependência nova; o `audioop` saiu
no Python 3.13). Para mais segurança das caixas e dos amplificadores: corta os agudos fortes e segura os picos.

v2.8.13: EQUALIZAÇÃO DA VOZ (só o ADM muda; `Equalizacao`): grave (low-shelf 150 Hz), médio (peaking 1 kHz, Q 0,9), agudo
(high-shelf 3,5 kHz, S = 1), todos de -12 a +12 dB, e `reforco` (0 a +12 dB, ganho linear). Roda no MESMO laço, ANTES do passa-baixa
e do limitador (que continua por último, com o MESMO teto: com tudo no máximo o pico segue <= teto). Cada filtro em 0 dB é pulado; com as
quatro em 0 (ou `eq=None`) o caminho é o de antes da v2.8.13 e a saída é IDÊNTICA. Taxa < `LIMITADOR_TAXA_MIN`: pula a EQ (só limita).
v2.8.14: LIMITE DE SEGURANÇA DESLIGÁVEL (decisão do Artur, 18/12/2026, com confirmação no painel): `com_teto=False` (parâmetro explícito;
o padrão é COM teto) aplica só a EQ + o reforço, SEM o passa-baixa de 6 kHz e SEM o limitador de pico; o único freio é o corte duro no
fundo de escala do int16 (nunca estoura nem dá a volta). Sem teto o pico PODE passar de 0,5 (distorção; risco para amplificadores e
tweeters). Com a EQ neutra o servidor nem decodifica: toca a fala original. Quem decide ligar/desligar é o servidor (estado em memória).
CONTRATO: com o limite de segurança LIGADO a EQ roda antes do passa-baixa e do limitador (como na v2.8.13). Falha no
processamento = a fala original toca (o servidor nunca deixa o anúncio falhar). Custo: ~2-2,5x o do limitador sozinho com as 3 bandas + reforço (cada banda ~+0,1 s por 10 s de fala).

Duas etapas, num laço só com variáveis locais (~1 µs por amostra: 10 s de fala a 44,1 kHz mono levam ~0,45 s):

  1. Passa-baixa Butterworth de 2ª ordem (biquad do "Audio EQ Cookbook", Q = 1/sqrt(2)) em `LIMITADOR_CORTE_HZ`
     (6 kHz). Só vale se a taxa comporta o corte com folga (`LIMITADOR_TAXA_MIN`); abaixo disso (ex.: 8 kHz) pula o
     filtro e faz só o teto.
  2. Limitador de pico: teto `LIMITADOR_TETO` (0,5 = -6 dBFS, o mesmo teto das sinetas), ataque INSTANTÂNEO (o ganho
     cai para teto/|y| na amostra que passa) e liberação exponencial de `LIMITADOR_LIBERACAO_S`. Nunca aumenta o
     volume (sem ganho de compensação). A saída tem SEMPRE |amostra| <= teto x 32767.

Medido com voz real do edge-tts: agudos acima de 5 kHz -6 dB e RMS só -0,4 dB (a fala continua com o mesmo volume).

Limitações conhecidas: o laço roda na thread do pedido e disputa o GIL (~0,3 s por 10 s de fala); o ataque é instantâneo, sem
lookahead (se houver chiado em fala forte, a evolução é uma rampa de ~1 ms com lookahead). Fala acima de `LIMITADOR_MAX_S` é
TRUNCADA nesse tamanho (a fala toca no máximo ~85 s: nada audível se perde), nunca recusada (recusar deixaria passar sem limite).

Este módulo é puro: sem pygame, sem Flask, sem o servidor. Quem decodifica o mp3 (o mixer) e quem decide quando
limitar é o servidor; aqui só entram bytes PCM 16 bits ou um WAV PCM 16 bits e saem arquivos WAV.
"""

from __future__ import annotations

import contextlib
import math
import os
import sys
import uuid
import wave
from array import array
from pathlib import Path
from typing import NamedTuple

LIMITADOR_CORTE_HZ = 6000.0     # passa-baixa: acima disto a fala é atenuada
LIMITADOR_TETO = 0.5            # teto de pico (fração da escala; 0,5 = -6 dBFS, igual ao `_PICO` das sinetas)
LIMITADOR_LIBERACAO_S = 0.08    # volta do ganho ao normal depois de um pico
LIMITADOR_TAXA_MIN = 16000      # abaixo desta taxa o filtro de 6 kHz não se aplica (só o teto)
LIMITADOR_MAX_S = 100.0         # acima disto não processa (a fala tem teto de 80 s)
_Q_BUTTERWORTH = 1.0 / math.sqrt(2.0)
_ESCALA = 32767.0
_TAXA_MAX = 192000
EQ_GRAVE_HZ = 150.0             # low-shelf (v2.8.13)
EQ_MEDIO_HZ = 1000.0            # peaking (v2.8.13)
EQ_MEDIO_Q = 0.9
EQ_AGUDO_HZ = 3500.0            # high-shelf, S = 1 (v2.8.13)
EQ_BANDA_MAX_DB = 12            # grave/médio/agudo: -12..+12
EQ_REFORCO_MAX_DB = 12          # reforço: 0..+12
_CANAIS_MAX = 8                 # até 7.1; estéreo/mono são o normal


class Equalizacao(NamedTuple):
    """Equalização da voz em dB inteiros (v2.8.13). Tudo 0 = sem EQ (saída idêntica à do limitador sozinho)."""

    grave: int = 0
    medio: int = 0
    agudo: int = 0
    reforco: int = 0

    def neutra(self) -> bool:
        return not (self.grave or self.medio or self.agudo or self.reforco)


EQ_NEUTRA = Equalizacao()


def _validar_eq(eq: Equalizacao | None) -> Equalizacao:
    """None = neutra. ValueError se algum valor não é int (nem bool) na faixa (defesa: o servidor já valida)."""
    if eq is None:
        return EQ_NEUTRA
    try:
        valores = tuple(eq)
    except TypeError:
        raise ValueError("equalização inválida") from None
    if len(valores) != 4 or any(type(v) is not int for v in valores):
        raise ValueError("equalização inválida")
    for v in valores[:3]:
        if not -EQ_BANDA_MAX_DB <= v <= EQ_BANDA_MAX_DB:
            raise ValueError("equalização inválida")
    if not 0 <= valores[3] <= EQ_REFORCO_MAX_DB:
        raise ValueError("equalização inválida")
    return Equalizacao(*valores)


class ErroLimitador(ValueError):
    """ValueError com um `motivo` fixo (`formato` | `canais`) para a contagem de falhas do servidor (nunca texto livre)."""

    def __init__(self, mensagem: str, motivo: str) -> None:
        super().__init__(mensagem)
        self.motivo = motivo


_substituir = os.replace        # indireção: os testes trocam SÓ esta (nunca o os.replace do processo)


def _biquad_eq(tipo: str, db: float, freq: float, taxa: int) -> tuple[float, float, float, float, float]:
    """(b0, b1, b2, a1, a2) já divididos por a0: "Audio EQ Cookbook" (RBJ) `lowshelf` | `highshelf` (S = 1) | `peaking` (Q 0,9)."""
    a = 10.0 ** (db / 40.0)
    w = 2.0 * math.pi * freq / taxa
    c = math.cos(w)
    s = math.sin(w)
    if tipo == "peaking":
        alfa = s / (2.0 * EQ_MEDIO_Q)
        b0, b1, b2 = 1.0 + alfa * a, -2.0 * c, 1.0 - alfa * a
        a0, a1, a2 = 1.0 + alfa / a, -2.0 * c, 1.0 - alfa / a
    else:
        dobro = 2.0 * math.sqrt(a) * (s / 2.0 * math.sqrt(2.0))   # S = 1: alfa = sin(w)/2 * sqrt(2)
        if tipo == "lowshelf":
            b0 = a * ((a + 1.0) - (a - 1.0) * c + dobro)
            b1 = 2.0 * a * ((a - 1.0) - (a + 1.0) * c)
            b2 = a * ((a + 1.0) - (a - 1.0) * c - dobro)
            a0 = (a + 1.0) + (a - 1.0) * c + dobro
            a1 = -2.0 * ((a - 1.0) + (a + 1.0) * c)
            a2 = (a + 1.0) + (a - 1.0) * c - dobro
        else:
            b0 = a * ((a + 1.0) + (a - 1.0) * c + dobro)
            b1 = -2.0 * a * ((a - 1.0) + (a + 1.0) * c)
            b2 = a * ((a + 1.0) + (a - 1.0) * c - dobro)
            a0 = (a + 1.0) - (a - 1.0) * c + dobro
            a1 = 2.0 * ((a - 1.0) - (a + 1.0) * c)
            a2 = (a + 1.0) - (a - 1.0) * c - dobro
    return b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0


def _coeficientes(taxa: int, ganho: float = 1.0) -> tuple[float, float, float, float]:
    """Coeficientes (b0, b1, a1, a2) já divididos por a0 do passa-baixa RBJ (b2 = b0). `ganho` (reforço) multiplica o numerador."""
    w = 2.0 * math.pi * LIMITADOR_CORTE_HZ / taxa
    alfa = math.sin(w) / (2.0 * _Q_BUTTERWORTH)
    c = math.cos(w)
    a0 = 1.0 + alfa
    b0 = (1.0 - c) / 2.0 / a0 * ganho
    return b0, 2.0 * b0, -2.0 * c / a0, (1.0 - alfa) / a0


def _processar_sem_teto(amostras: array, taxa: int, eq: Equalizacao) -> array:
    """v2.8.14: só EQ (bandas, se a taxa >= `LIMITADOR_TAXA_MIN`) + reforço linear; SEM passa-baixa e SEM limitador de pico. O corte duro
    em +-32767 é a única trava (nunca estoura o int16). Taxa < `LIMITADOR_TAXA_MIN`: cópia da fala (ignora EQ e reforço), como o caminho
    COM teto, que nessa taxa também não aplica a EQ nem o reforço."""
    saida = array("h", bytes(2 * len(amostras)))
    if taxa < LIMITADOR_TAXA_MIN:
        saida[:] = amostras
        return saida
    ganho = 10.0 ** (eq.reforco / 20.0)
    liga_g, liga_m, liga_a = ((bool(eq.grave), bool(eq.medio), bool(eq.agudo)) if taxa >= LIMITADOR_TAXA_MIN
                              else (False, False, False))
    gb0 = gb1 = gb2 = ga1 = ga2 = mb0 = mb1 = mb2 = ma1 = ma2 = ab0 = ab1 = ab2 = aa1 = aa2 = 0.0
    if liga_g:
        gb0, gb1, gb2, ga1, ga2 = _biquad_eq("lowshelf", eq.grave, EQ_GRAVE_HZ, taxa)
    if liga_m:
        mb0, mb1, mb2, ma1, ma2 = _biquad_eq("peaking", eq.medio, EQ_MEDIO_HZ, taxa)
    if liga_a:
        ab0, ab1, ab2, aa1, aa2 = _biquad_eq("highshelf", eq.agudo, EQ_AGUDO_HZ, taxa)
    gs1 = gs2 = ms1 = ms2 = as1 = as2 = 0.0
    i = 0
    for xi in amostras:
        v = float(xi)
        if liga_g:
            w = gb0 * v + gs1
            gs1 = gb1 * v - ga1 * w + gs2
            gs2 = gb2 * v - ga2 * w
            v = w
        if liga_m:
            w = mb0 * v + ms1
            ms1 = mb1 * v - ma1 * w + ms2
            ms2 = mb2 * v - ma2 * w
            v = w
        if liga_a:
            w = ab0 * v + as1
            as1 = ab1 * v - aa1 * w + as2
            as2 = ab2 * v - aa2 * w
            v = w
        v *= ganho
        if v > _ESCALA:
            v = _ESCALA
        elif v < -_ESCALA:
            v = -_ESCALA
        saida[i] = int(v)
        i += 1
    return saida


def processar_mono(amostras: array, taxa: int, eq: Equalizacao | None = None, com_teto: bool = True) -> array:
    """
    [EQ da voz (v2.8.13)] + passa-baixa + limitador de pico num canal (`array('h')`) e devolve outro `array('h')` do mesmo tamanho.
    Entrada vazia devolve vazia. Taxa fora de 1..192000 ou `eq` torta = ValueError. Nunca altera a entrada. `eq` neutra/None = a
    saída de antes da EQ (idêntica); taxa < `LIMITADOR_TAXA_MIN` ignora a EQ. Com `com_teto=True` (padrão) a saída nunca passa do teto.
    v2.8.14: `com_teto=False` = só EQ + reforço, sem passa-baixa e sem limitador de pico (só o corte duro do int16; o pico pode passar de 0,5).
    """
    if not isinstance(taxa, int) or isinstance(taxa, bool) or not 1 <= taxa <= _TAXA_MAX:
        raise ValueError("taxa inválida")
    eq = _validar_eq(eq)
    if com_teto is not True:
        if com_teto is not False:
            raise ValueError("com_teto inválido")
        return _processar_sem_teto(amostras, taxa, eq)
    saida = array("h", bytes(2 * len(amostras)))
    if not len(amostras):
        return saida
    teto = LIMITADOR_TETO * _ESCALA
    lib = math.exp(-1.0 / (LIMITADOR_LIBERACAO_S * taxa))
    k = 1.0 - lib
    g = 1.0
    i = 0
    if taxa >= LIMITADOR_TAXA_MIN and (eq.grave or eq.medio or eq.agudo):
        # EQ + passa-baixa + limitador no mesmo laço. O reforço (linear) entra no numerador do passa-baixa (equivale a multiplicar
        # antes dele; o limitador segue por último). Cada banda em 0 dB é pulada. Coeficientes e estados em locais.
        b0, b1, a1, a2 = _coeficientes(taxa, 10.0 ** (eq.reforco / 20.0))
        liga_g, liga_m, liga_a = bool(eq.grave), bool(eq.medio), bool(eq.agudo)
        gb0 = gb1 = gb2 = ga1 = ga2 = mb0 = mb1 = mb2 = ma1 = ma2 = ab0 = ab1 = ab2 = aa1 = aa2 = 0.0
        if liga_g:
            gb0, gb1, gb2, ga1, ga2 = _biquad_eq("lowshelf", eq.grave, EQ_GRAVE_HZ, taxa)
        if liga_m:
            mb0, mb1, mb2, ma1, ma2 = _biquad_eq("peaking", eq.medio, EQ_MEDIO_HZ, taxa)
        if liga_a:
            ab0, ab1, ab2, aa1, aa2 = _biquad_eq("highshelf", eq.agudo, EQ_AGUDO_HZ, taxa)
        gs1 = gs2 = ms1 = ms2 = as1 = as2 = 0.0   # biquads da EQ em forma transposta (menos cópias de estado por amostra)
        ls1 = ls2 = 0.0
        for xi in amostras:
            v = xi
            if liga_g:
                w = gb0 * v + gs1
                gs1 = gb1 * v - ga1 * w + gs2
                gs2 = gb2 * v - ga2 * w
                v = w
            if liga_m:
                w = mb0 * v + ms1
                ms1 = mb1 * v - ma1 * w + ms2
                ms2 = mb2 * v - ma2 * w
                v = w
            if liga_a:
                w = ab0 * v + as1
                as1 = ab1 * v - aa1 * w + as2
                as2 = ab2 * v - aa2 * w
                v = w
            y = b0 * v + ls1   # passa-baixa também transposto (b2 = b0)
            ls1 = b1 * v - a1 * y + ls2
            ls2 = b0 * v - a2 * y
            av = y if y >= 0 else -y
            if g < 1.0:
                g += (1.0 - g) * k
            if av * g > teto:
                g = teto / av
            saida[i] = int(y * g)   # |y*g| <= teto*32767 < 32768: nunca estoura o int16
            i += 1
    elif taxa >= LIMITADOR_TAXA_MIN:   # sem bandas: o laço de sempre; o reforço (se houver) entra no numerador do passa-baixa
        b0, b1, a1, a2 = _coeficientes(taxa, 10.0 ** (eq.reforco / 20.0) if eq.reforco else 1.0)
        x1 = x2 = y1 = y2 = 0.0
        for xi in amostras:
            y = b0 * (xi + x2) + b1 * x1 - a1 * y1 - a2 * y2
            x2 = x1
            x1 = xi
            y2 = y1
            y1 = y
            av = y if y >= 0 else -y
            if g < 1.0:   # primeiro a liberação, depois o teste: a saída nunca passa do teto (nem na amostra da subida do ganho)
                g += (1.0 - g) * k
            if av * g > teto:
                g = teto / av
            saida[i] = int(y * g)
            i += 1
    else:   # taxa baixa demais para o filtro: só o teto de pico
        for xi in amostras:
            av = xi if xi >= 0 else -xi
            if g < 1.0:   # primeiro a liberação, depois o teste: a saída nunca passa do teto (nem na amostra da subida do ganho)
                g += (1.0 - g) * k
            if av * g > teto:
                g = teto / av
            saida[i] = int(xi * g)
            i += 1
    return saida


def _gravar_wav(destino: Path, canais: int, taxa: int, amostras: array) -> Path:
    """Grava o WAV 16 bits num temporário ao lado e troca por `os.replace` (nunca deixa meio arquivo)."""
    temporario = destino.with_name(f"{destino.name}.{uuid.uuid4().hex}.tmp")
    try:
        dados = array("h", amostras)
        if sys.byteorder == "big":
            dados.byteswap()   # WAV é little-endian
        with wave.open(str(temporario), "wb") as arq:
            arq.setnchannels(canais)
            arq.setsampwidth(2)
            arq.setframerate(taxa)
            arq.writeframes(dados.tobytes())
        _substituir(temporario, destino)
    finally:
        with contextlib.suppress(OSError):
            temporario.unlink(missing_ok=True)   # no-op depois do replace
    return destino


def _limitar_amostras(amostras: array, taxa: int, canais: int, destino: Path, eq: Equalizacao | None = None,
                      com_teto: bool = True) -> Path:
    """Processa as amostras intercaladas (`canais` 1 ou 2) e grava o WAV. Canais iguais viram um WAV MONO."""
    if canais == 1:
        return _gravar_wav(destino, 1, taxa, processar_mono(amostras, taxa, eq, com_teto))
    esquerdo = amostras[0::canais]
    if all(esquerdo == amostras[c::canais] for c in range(1, canais)):   # comparação em C: fala mono duplicada
        return _gravar_wav(destino, 1, taxa, processar_mono(esquerdo, taxa, eq, com_teto))
    saida = array("h", bytes(2 * len(amostras)))
    for c in range(canais):
        saida[c::canais] = processar_mono(amostras[c::canais], taxa, eq, com_teto)
    return _gravar_wav(destino, canais, taxa, saida)


def _validar_formato(taxa: int, canais: int) -> None:
    """ValueError se a taxa ou os canais não valem. (Duração longa NÃO é erro: o chamador trunca em `_max_quadros`.)"""
    if not isinstance(taxa, int) or isinstance(taxa, bool) or not 1 <= taxa <= _TAXA_MAX:
        raise ErroLimitador("taxa inválida", "formato")
    if not isinstance(canais, int) or isinstance(canais, bool) or not 1 <= canais <= _CANAIS_MAX:
        raise ErroLimitador("canais inválidos", "canais")


def _max_quadros(taxa: int) -> int:
    """Quadros (amostras por canal) que o limitador processa: `LIMITADOR_MAX_S` segundos."""
    return int(LIMITADOR_MAX_S * taxa)


def limitar_pcm16(bruto: bytes, taxa: int, canais: int, destino: Path, eq: Equalizacao | None = None,
                  com_teto: bool = True) -> Path:
    """
    PCM 16 bits intercalado (o `Sound.get_raw()` do pygame com mixer -16) -> WAV limitado em `destino`.
    Se todos os canais forem iguais, processa uma vez e grava WAV MONO; senão processa cada canal. Bytes que sobram
    de um quadro incompleto são descartados. Duração acima de `LIMITADOR_MAX_S` é TRUNCADA nesse tamanho. `com_teto=False` (v2.8.14): ver `processar_mono`.
    """
    _validar_formato(taxa, canais)
    eq = _validar_eq(eq)
    passo = 2 * canais
    bruto = bytes(bruto[: min(len(bruto) - len(bruto) % passo, _max_quadros(taxa) * passo)])   # corta ANTES de copiar
    amostras = array("h")
    amostras.frombytes(bruto)   # o mixer entrega na ordem nativa da máquina
    return _limitar_amostras(amostras, taxa, canais, destino, eq, com_teto)


def limitar_wav(origem: Path, destino: Path, eq: Equalizacao | None = None, com_teto: bool = True) -> Path:
    """
    WAV PCM 16 bits (o do pyttsx3 `save_to_file`) -> WAV limitado em `destino` (pode ser o mesmo arquivo).
    `eq` (v2.8.13): equalização da voz; `com_teto=False` (v2.8.14): sem passa-baixa e sem limitador de pico. Qualquer outro formato (8 ou 24 bits, mais de 8 canais, ilegível) = ValueError. Duração acima do máximo é truncada.
    """
    try:
        with wave.open(str(origem), "rb") as arq:
            canais, largura, taxa, quadros = (arq.getnchannels(), arq.getsampwidth(),
                                              arq.getframerate(), arq.getnframes())
            if largura != 2:
                raise ErroLimitador("só WAV de 16 bits", "formato")
            _validar_formato(taxa, canais)
            bruto = arq.readframes(min(quadros, _max_quadros(taxa)))   # duração longa: trunca, não lê tudo
    except (wave.Error, EOFError) as exc:
        raise ErroLimitador("WAV ilegível", "formato") from exc
    amostras = array("h")
    amostras.frombytes(bruto[: len(bruto) - len(bruto) % (2 * canais)])
    if sys.byteorder == "big":
        amostras.byteswap()   # WAV é little-endian
    return _limitar_amostras(amostras, taxa, canais, destino, _validar_eq(eq), com_teto)
