/* Proclamare — interface do painel de controle (contrato v2.8 "Aviso sonoro e voz da loja"; v2.7 "Salvar playlists"; v2.6 "Listas e Programação"; v2.5 "Mensagens e Desligar"; base v2.4.2: Spotify; v2.4.1: tempo da música)
   -----------------------------------------------------------------------
   Sem frameworks e sem build: um único IIFE.

   Spotify: controlado via Spotify Connect — este navegador NUNCA toca o
   áudio, só manda comandos ao servidor, que fala com a API do Spotify e com
   o app oficial já aberto no computador da loja.

   YouTube: um computador fica em modo "O tocador" (mantém a aba aberta,
   tocando de verdade, e obedece comandos via LONG-POLL); os demais ficam em
   "Controle remoto" (só enfileiram comandos).

   Minhas músicas (v2.4): os arquivos da pasta do PC da loja tocam num <audio>
   oculto da MESMA aba tocadora, na MESMA fila do YouTube. O navegador só
   conhece ids opacos (16 hex): nunca caminho de arquivo. Todo texto vindo do
   servidor (título, artista, nome de arquivo) entra no DOM só por textContent.
   O envio de músicas é a ÚNICA requisição que não é JSON (multipart via XHR).

   Tempo da música (v2.4.1): o "Tocando agora" mostra decorrido/total e uma barra.
   A aba tocadora manda posicao_s/duracao_s no heartbeat e obedece a ação "seek"
   (<audio>.currentTime ou YT.Player.seekTo); o controle remoto interpola a posição
   (posicao_s + posicao_idade_ms) e pode mandar "seek". No Spotify a barra é só leitura.

   Spotify (v2.4.2): erros com causa. O servidor devolve "error" (texto pronto) + "codigo"
   (premium | sem_dispositivo | reconectar | limite | indisponivel) e o /api/spotify/status traz
   "reason" (ok | reconectar | rede | sem_config | sem_token) e "api_ok"/"api_codigo"/"api_error".
   A lâmpada fica verde (tudo certo), âmbar (com motivo: sem acesso, app fechado, limite, sem
   internet, autorização vencida) ou apagada (precisa conectar/configurar); queda de internet NÃO
   volta para "Conecte o Spotify". A volta do login (/?spotify=connected|nocfg|local|rate|error
   &motivo=...) aceita só valores de uma lista fixa. Client ID/Secret: 32 hexadecimais, com
   limpeza de espaços/aspas antes de enviar. O anúncio pode trazer musica_aviso.

   Mensagens prontas (v2.5): os botões vêm de GET /api/mensagens ({versao, de_fabrica, mensagens:[{id,titulo,texto}]});
   se a API falhar ficam os botões de fábrica do HTML. O botão "Editar" abre um diálogo com um RASCUNHO (nome até 40,
   texto até 500, no máximo 24; subir/descer, remover com "Desfazer", adicionar, restaurar de fábrica) e envia tudo de
   uma vez em POST /api/mensagens {versao, mensagens}. Erros 400 trazem "campo"/"indice" (aviso embaixo do campo);
   409 "versao_mudou" = outro aparelho salvou antes (oferece "Recarregar" ou "Manter o que digitei", que grava
   por cima ao salvar); 429 = muitas gravações. Se o diálogo fechar sujo sem perguntar (Esc duas vezes no
   Chrome/Edge), o rascunho fica só na memória da aba e é oferecido na próxima abertura. Qualquer aparelho
   com acesso (PC local ou celular com PIN) pode editar.

   Desligar (v2.5): /api/auth/status traz "pode_desligar" (true só no PC local) e só então aparece o botão ⏻.
   POST /api/sistema/desligar {} -> 202 (o servidor encerra em ~0,5 s) | 409 (anúncio tocando ou envio de músicas em
   andamento: não desliga) | 403 (remoto). O servidor manda "pause" ao Tocador de outras abas; o Spotify continua
   no aplicativo Spotify.
   No 202 esta aba para o <audio>, o player do YouTube, o long-poll e todos os polls (stopAll) e mostra a tela
   "Proclamare desligado"; não tenta reconectar.

   Listas (v2.6): "Minhas músicas" ganha a seção "Listas" (cartões com Tocar, Embaralhar, Editar e Apagar) e o botão
   "+ Lista" em cada música. GET /api/listas (resumos), GET /api/listas/<id> (músicas na ordem; as que saíram da pasta
   vêm "disponivel": false), POST /api/listas (criar), POST /api/listas/<id> {versao, nome?, musicas?} (a lista INTEIRA, na
   ordem), /apagar {versao} e /tocar {embaralhar?} (= "Tocar pasta": troca fila e música; 409 "sem_tocador" se não há
   aba Tocador). Só ids opacos; 409 "versao_mudou" = outro aparelho mexeu na mesma lista (o editor guarda o que foi
   montado e pede para salvar de novo). Nomes e títulos entram no DOM só por textContent.

   Programação (v2.6): bloco "Programação" (3ª aba "Horários" no celular; abaixo do Anúncio no computador).
   GET /api/programacao -> {versao, agora (hora do PC da loja), itens, proximas, historico, tocando, tocador_vivo};
   POST /api/programacao {versao, itens} SUBSTITUI a lista inteira (cada mudança do painel reaplica só a sua alteração
   sobre a lista atual se houver 409 "versao_mudou"); POST /api/programacao/<id>/testar ("Tocar agora", 202) e
   /parar. Cada item traz "origem" (local|remoto, só leitura: o painel mostra "Criado pelo celular" e nunca a devolve no POST);
   mais de 60 min de áudio num mesmo dia da semana = 400 "limite_diario" (a mensagem do servidor vai ao toast); POST
   /api/auth/pin e /revogar devolvem "programacao_remota" (quantos horários vieram de aparelhos remotos) e o painel avisa.
   Áudio (mp3/ogg/wav/flac, até 10 min) e anúncio de texto tocam pelo servidor, com o navegador fechado, e PAUSAM a
   música; lista troca a música e precisa da aba Tocador. Os avisos do histórico são mapeados pelo "motivo" (tocador_fechado,
   ocupado, atrasado…), nunca pelo texto. Durante um áudio agendado, /api/announce responde 409 e o painel mostra a
   mensagem do servidor ("Programação tocando: <nome>").

   Segurança (v2.7.1, só no PC da loja; remoto recebe 403 e a seção nem aparece): /api/auth/status traz "seguranca"
   (tentativas de PIN, acessos, túneis, alerta) -> selo no botão de Configurações e a seção "Segurança";
   /api/auth/alertas/visto, /api/auth/liberar, GET /api/seguranca/remotos e POST /api/seguranca/remotos/aprovar
   ("Feito por aparelhos da rede"); /api/auth/pin e /revogar com opções de revisão (desativar_remotos,
   remover_remotos, restaurar_mensagens, limpar_fila) escolhidas numa confirmação ANTES de chamar;
   /api/spotify/desconectar; /api/announce com 429 (10/min por aparelho remoto) e texto sem caracteres invisíveis.
   O "Sair" de um aparelho remoto apaga o histórico de anúncios e tudo o que o painel guardou no navegador
   (fica só o tema).

   Voz da loja e aviso sonoro (v2.8): motor, voz, velocidade e o aviso antes do anúncio são da LOJA (GET/POST
   /api/voz; "Vale para todos os aparelhos"). O painel relê a cada minuto pelo agendador (pausa com a aba oculta e
   enquanto há mudança a gravar), não reaplica um campo com mudança pendente, mantém os controles desligados até a 1ª
   leitura e, se ela falhar, avisa e tenta de novo. /api/announce leva só {text} ou {text, teste:true} (o "Testar
   caixas" não toca o aviso); "Ouvir" = POST /api/voz/ouvir {aviso} (409 mostra o "error" do servidor; 429 = 6/min por
   aparelho remoto ou 20/10 min na loja toda). /api/voices não é mais usada (ficou só local).

   Contas e perfis (v2.8, Parte B): /api/auth/status traz "modo_contas", "precisa_criar_adm", "conta" e "permissoes".
   Modo PIN (nenhuma conta): tudo como antes (pode() = sempre true) + no PC das caixas o convite "Criar conta de
   administrador" (POST /api/auth/primeiro-adm; não bloqueia nada). Modo contas: tela de entrar com usuário e senha
   (POST /api/auth/login; 401 = sempre "Usuário ou senha incorretos."; 429 = bloqueio com o texto do servidor), também
   no PC das caixas; barra da conta no topo (nome, função, "Trocar minha senha" = POST /api/conta/senha, "Sair" =
   POST /api/auth/logout). aplicarPermissoes() esconde [data-perm] sem a capacidade (classe perm-off) e os pollers de
   áreas escondidas não rodam (enabled() com pode()); 403 "sem_permissao" relê as permissões, sem laço nem toast.
   Sessão do PC das caixas: 5 min sem uso; o painel manda "X-Proclamare-Atividade: 1" só até 60 s depois do último
   clique/tecla. 401 com codigo "login_requerido" = tela de entrar; no PC das caixas com a aba em "Tocador da loja"
   a porta abre POR CIMA (html[data-gate-sobre]) e o heartbeat, o long-poll, o "pop" da fila e o <audio>/YouTube
   seguem (rotaDoTocador: as mesmas rotas que o servidor libera sem login para o PC).

   Regras de segurança deste arquivo (CSP do servidor):
   - nada de innerHTML/eval com dados de API ou do usuário (só textContent
     e createElement);
   - nenhum <script>/<style>/handler inline: estilos dinâmicos usam apenas
     element.style.setProperty / classList (permitidos pela CSP);
   - todo POST /api/* sai com Content-Type: application/json (única exceção:
     o envio de músicas, multipart/form-data, com o boundary posto pelo navegador).
   ----------------------------------------------------------------------- */
(function () {
  "use strict";

  // ======================================================================
  // 1. Constantes
  // ======================================================================
  const MAX_CHARS = 500; // igual ao backend
  const HISTORY_MAX = 20;
  const TEST_TEXT = "Teste, um, dois, três. Este é um teste do sistema de som da loja.";
  const IDLE_YT = "— nada tocando —"; // texto-padrão enviado/recebido no estado do YouTube
  const LS = {
    history: "proclamare_history",
    prefs: "proclamare_prefs",
    source: "proclamare_source",
    lib: "proclamare_lib", // ordem da lista e "embaralhar" das Minhas músicas
    ytMode: "youtube_mode", // chave antiga, mantida
    conta: "proclamare_conta", // v2.8: id opaco da última conta logada neste navegador (outra pessoa = limpa o composer)
  };
  const ENGINES = ["auto", "online", "offline"];
  const VOICES = ["francisca", "seraphina", "remy"];
  // v2.8.9: o Antônio saiu; "antonio" vindo de preferência antiga/item vale como "remy"
  const VOZES_ANTIGAS = { antonio: "remy" };
  const vozAtual = (v) => (typeof v === "string" && Object.prototype.hasOwnProperty.call(VOZES_ANTIGAS, v) ? VOZES_ANTIGAS[v] : v);
  const DEVICE_RE = /^[A-Za-z0-9]{1,128}$/;
  // Spotify v2.4.2: listas FIXAS do servidor (qualquer outro valor é ignorado)
  const SP_CODIGOS = ["premium", "sem_dispositivo", "reconectar", "limite", "indisponivel"];
  const SP_REASONS = ["ok", "reconectar", "rede", "sem_config", "sem_token"];
  const SP_BACK_FALHAS = ["nocfg", "local", "rate"];
  const SP_BACK_MOTIVOS = ["negado", "state", "credenciais", "rede", "redirect"];
  const SIG_REINICIO = "\u0000"; // assinatura de render que nunca coincide com um estado real
  const SP_AVISOS_MUSICA = ["musica_nao_abaixada", "musica_nao_restaurada"];
  const SP_CODE_RE = /^[0-9a-f]{32}$/i; // Client ID e Client Secret
  const SP_CODE_MSG = "Cole só o código (32 letras e números).";
  const TRACK_URI_RE = /^spotify:track:[A-Za-z0-9]+$/;
  const CONTEXT_URI_RE = /^spotify:(playlist|album|artist):[A-Za-z0-9]+$/;
  const YT_VIDEO_RE = /^[A-Za-z0-9_-]{11}$/;
  const YT_LIST_RE = /^[A-Za-z0-9_-]{2,64}$/;
  const YT_PLAYLIST_MAX = 200; // igual ao servidor
  const YT_QUEUE_MAX = 200; // teto da fila (v2.4: cabem pastas inteiras)
  const MUSIC_ID_RE = /^[0-9a-f]{16}$/; // id opaco de uma música (nunca caminho)
  const YT_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"];
  const SVG_NS = "http://www.w3.org/2000/svg";

  // ======================================================================
  // 2. Utilitários
  // ======================================================================
  /** getElementById que falha alto se o HTML e o JS saírem de sincronia. */
  function $(id) {
    const el = document.getElementById(id);
    if (!el) throw new Error("Elemento #" + id + " não encontrado no HTML.");
    return el;
  }

  const rootEl = document.documentElement;
  const reducedMotionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tabModeMQ = window.matchMedia("(max-width: 767.98px)"); // mesmo ponto de corte do CSS (tab bar só no celular)
  const prefersReducedMotion = () => reducedMotionMQ.matches;

  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const isNum = (n) => typeof n === "number" && Number.isFinite(n);

  /** Atualiza textContent só quando mudou (evita trabalho de layout à toa). */
  function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  function formatTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const mm = Math.floor((total % 3600) / 60);
    const ss = String(total % 60).padStart(2, "0");
    return h ? h + ":" + String(mm).padStart(2, "0") + ":" + ss : mm + ":" + ss;
  }

  function truncate(text, max) {
    return text.length > max ? text.slice(0, max - 1) + "…" : text;
  }

  /** Dorme `ms`, acordando antes se o sinal for abortado. */
  function sleep(ms, signal) {
    return new Promise((resolve) => {
      let onAbort = null;
      const timer = setTimeout(() => {
        // remove o listener para não acumular em quedas longas do servidor
        if (signal && onAbort) signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      if (signal) {
        onAbort = () => { clearTimeout(timer); resolve(); };
        signal.addEventListener("abort", onAbort, { once: true });
      }
    });
  }

  /** Throttle com chamada final garantida (trailing). */
  function throttle(fn, wait) {
    let last = 0;
    let timer = 0;
    let pending = null;
    function fire() {
      timer = 0;
      last = Date.now();
      const args = pending;
      pending = null;
      if (args) fn(...args);
    }
    function throttled(...args) {
      pending = args;
      const remaining = wait - (Date.now() - last);
      if (remaining <= 0) {
        if (timer) { clearTimeout(timer); timer = 0; }
        fire();
      } else if (!timer) {
        timer = setTimeout(fire, remaining);
      }
    }
    throttled.cancel = () => {
      if (timer) { clearTimeout(timer); timer = 0; }
      pending = null;
    };
    return throttled;
  }

  /** Apenas URLs https são aceitas como imagem (a CSP restringe os hosts). */
  function safeImageUrl(value) {
    if (typeof value !== "string" || value.length > 600) return null;
    try {
      const u = new URL(value);
      return u.protocol === "https:" ? u.href : null;
    } catch (e) {
      return null;
    }
  }

  /** Cria <svg><use href="#i-nome"></svg> sem innerHTML. */
  function makeIcon(name) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", "#i-" + name);
    svg.appendChild(use);
    return svg;
  }

  // ---- localStorage (qualquer acesso pode lançar: modo privado, cota…) ----
  const store = {
    get(key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, value); } catch (e) { /* ignora */ }
    },
    remove(key) {
      try { window.localStorage.removeItem(key); } catch (e) { /* ignora */ }
    },
  };

  // Migração única das chaves antigas "anunciador_*" -> "proclamare_*"
  // (ninguém perde histórico/preferências). A do tema é migrada no theme.js.
  (function migrateKeys() {
    const pairs = [["anunciador_history", LS.history], ["anunciador_prefs", LS.prefs], ["anunciador_source", LS.source]];
    for (const [oldKey, newKey] of pairs) {
      try {
        const v = window.localStorage.getItem(oldKey);
        if (v !== null) {
          // Só copia se a chave nova ainda não existe; a antiga sempre é removida.
          if (window.localStorage.getItem(newKey) === null) window.localStorage.setItem(newKey, v);
          window.localStorage.removeItem(oldKey);
        }
      } catch (e) { /* ignora */ }
    }
  })();

  // ---- Estado de acesso (PIN) — preenchido por boot() ----
  // authLocked = true enquanto a porta (PIN / acesso desativado) está fechada.
  let authLocked = false;
  // v2.8: true enquanto a porta está fechada mas a aba "Tocador da loja" do PC das caixas segue tocando (o 401 não
  // para o heartbeat, o long-poll de comandos, a fila nem o <audio>/YouTube; ver rotaDoTocador e pararMenosTocador).
  let tocadorSobrevivendo = false;
  const auth = {
    loopbackSuspenso: false, supported: true, local: true, pinConfigured: false, authenticated: true, falhas: 0, bloqueioS: 0, podeDesligar: false,
    // v2.8 (Parte B): modo contas = login por usuário e senha; "conta" = {id, usuario, nome, funcao, perfil} (pública)
    // e "permissoes" = capacidades do perfil (contas.CAPACIDADES). Modo PIN: tudo como antes (pode() = sempre true).
    modoContas: false, conta: null, permissoes: [], permissoesLidas: false, precisaCriarAdm: false,
  };
  const TESTE_MUSICA_MSG = "Teste das caixas tocando. Aguarde o administrador parar."; // v2.8.10 (409 teste_tocando)
  const REMOTE_SPOTIFY_MSG = "As credenciais do Spotify são configuradas no computador da loja.";
  const isRemote = () => auth.supported && !auth.local;

  /**
   * O perfil logado tem a capacidade? Em modo PIN vale tudo (o comportamento de antes: o servidor também não dá 403).
   * A tela só esconde; quem recusa de verdade é o servidor (403 "sem_permissao").
   */
  function pode(capacidade) {
    if (auth.modoContas) return auth.permissoes.includes(capacidade);
    // v2.8.10: no modo PIN só "voz" segue a lista do servidor (a trava da voz para gerentes vale para o celular remoto);
    // o resto continua valendo tudo. Servidor antigo (sem a lista) = tudo, como antes.
    if (capacidade === "voz" && auth.permissoesLidas) return auth.permissoes.includes("voz");
    return true;
  }

  // ---- Autor (v2.8, P1): quem criou/alterou por último um horário, lista, playlist salva ou mensagem pronta ----
  // O servidor manda só "autor_nome" (e só quando existe). Em modo contas a tela mostra "Por <nome>" ou, sem autor,
  // "Antes das contas"; em modo PIN, nada (lá continua o selo "pelo celular" de sempre). O nome entra só por
  // textContent e NUNCA volta num POST: os corpos de gravação são montados campo a campo (listas brancas).
  const AUTOR_NOME_MAX = 60; // = contas.NOME_MAX
  /** autor_nome do servidor: uma linha, cortado em code points; "" se não veio. */
  function autorNomeLido(v) {
    return typeof v === "string" ? Array.from(v.replace(/\s+/g, " ").trim()).slice(0, AUTOR_NOME_MAX).join("") : "";
  }
  /** Texto do autor ("" em modo PIN). `semAutor` troca o "Antes das contas" (ex.: mensagens de fábrica). */
  function autorRotulo(nome, semAutor) {
    if (!auth.modoContas) return "";
    return nome ? "Por " + nome : semAutor || "Antes das contas";
  }
  /** Pinta a linha do autor de um cartão (some quando não há o que mostrar). */
  function pintarAutor(el, nome, semAutor) {
    const t = autorRotulo(nome, semAutor);
    setText(el, t);
    el.hidden = !t;
    el.classList.toggle("autor--antes", !!t && !nome);
  }

  // ---- Atividade (v2.8): a sessão do PC das caixas vence após 5 min sem uso ----
  // O servidor só renova essa sessão em requisições com "X-Proclamare-Atividade: 1"; o painel manda o cabeçalho só
  // nas requisições feitas até 60 s depois do último clique/tecla. Sondagens sem ninguém mexendo NÃO o mandam: é
  // assim que o PC compartilhado sai sozinho. Nos aparelhos da rede (sessão longa) o cabeçalho é inofensivo.
  const CAB_ATIVIDADE = "X-Proclamare-Atividade";
  const ATIVIDADE_JANELA_MS = 60000;
  const SESSAO_LOCAL_OCIOSA_MS = 300000; // = SESSAO_LOCAL_OCIOSA_S do servidor
  let ultimaAtividade = -Infinity; // performance.now() do último clique/tecla (relógio monotônico)
  const marcarAtividade = () => { ultimaAtividade = performance.now(); };
  document.addEventListener("pointerdown", marcarAtividade, { capture: true, passive: true });
  document.addEventListener("keydown", marcarAtividade, { capture: true, passive: true });
  const atividadeRecente = () => performance.now() - ultimaAtividade < ATIVIDADE_JANELA_MS;

  /**
   * Rotas que a aba Tocador do PC das caixas chama sozinha e que o servidor libera sem login (ROTAS_TOCADOR_LOCAL):
   * só elas saem com a porta fechada, e só enquanto `tocadorSobrevivendo`. A fila só no "pop" (exatamente {op:"pop"}).
   */
  function rotaDoTocador(method, url, body) {
    const path = String(url).split("?")[0];
    if (path === "/api/youtube/state") return method === "GET" || method === "POST";
    if (path === "/api/youtube/commands") return method === "GET";
    if (path === "/api/youtube/queue") {
      return method === "POST" && !!body && typeof body === "object" && Object.keys(body).length === 1 && body.op === "pop";
    }
    return method === "GET" && (path === "/api/musicas" || /^\/api\/musicas\/[0-9a-f]{16}\/(audio|capa)$/.test(path));
  }

  // ---- Helper único de API ----
  /**
   * Faz a requisição e devolve { ok, status, data } (data sempre é objeto).
   * Lança em erro de rede, timeout (name "TimeoutError") ou abort ("AbortError").
   * Todo POST sai com Content-Type: application/json (exigido pelo servidor).
   */
  async function request(method, url, body, opts) {
    const o = opts || {};
    // Porta fechada (sem sessão/PIN): nenhuma chamada sai — não martela o servidor.
    // v2.8: exceto as do Tocador da loja que sobrevive ao bloqueio no PC das caixas.
    if (authLocked && !o.auth && !(tocadorSobrevivendo && rotaDoTocador(method, url, body))) {
      const locked = new Error("Acesso bloqueado");
      locked.name = "AuthLockedError";
      throw locked;
    }
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, o.timeout || 10000);
    const relay = () => ctrl.abort();
    if (o.signal) {
      if (o.signal.aborted) ctrl.abort();
      else o.signal.addEventListener("abort", relay, { once: true });
    }
    try {
      const init = {
        method,
        signal: ctrl.signal,
        cache: "no-store",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      };
      if (atividadeRecente()) init.headers[CAB_ATIVIDADE] = "1"; // v2.8: renova a sessão de 5 min do PC das caixas
      if (method !== "GET") {
        init.headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body === undefined ? {} : body);
      }
      const res = await fetch(url, init);
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      const out = { ok: res.ok, status: res.status, data: data && typeof data === "object" ? data : {} };
      const retry = Number(res.headers.get("Retry-After")); // segundos (429 do /api/som/*)
      out.retryAfter = Number.isFinite(retry) && retry > 0 ? retry : 0;
      // v2.8 (P7): o servidor está em modo contas e o contas.json sumiu: ninguém entra até alguém resolver no PC.
      // Vale também para /api/auth/* (login, 1º ADM): mostra a tela de aviso uma vez, sem tentar de novo sozinho.
      if (res.status === 503 && out.data.codigo === "contas_indisponivel") {
        mostrarContasIndisponiveis(out.data);
        return out;
      }
      // Sessão expirada / PIN trocado / acesso remoto desativado: centralizado aqui.
      // (chamadas de /api/auth/* passam `auth: true` e tratam a própria resposta)
      if (!o.auth) {
        const code = out.data.auth;
        if ((res.status === 401 && code === "pin_requerido") || (res.status === 403 && code === "pin_nao_configurado")) {
          lockApp(code, out.data);
        } else if (res.status === 401 && out.data.codigo === "login_requerido") {
          // v2.8: algumas rotas de conta (ex.: /api/conta/senha) respondem só com o "codigo"
          lockApp("pin_requerido", out.data);
        } else if (res.status === 403 && out.data.codigo === "sem_permissao") {
          // v2.8: o perfil não pode (a tela ficou velha?). Sem toast nem nova tentativa aqui: relê as permissões
          // uma vez (com intervalo mínimo) e esconde o que não vale mais. Quem chamou trata a própria resposta.
          permissoesReler();
        }
      }
      return out;
    } catch (err) {
      if (timedOut) {
        const e = new Error("Tempo esgotado");
        e.name = "TimeoutError";
        throw e;
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (o.signal) o.signal.removeEventListener("abort", relay);
    }
  }
  const getJSON = (url, opts) => request("GET", url, undefined, opts);
  const postJSON = (url, body, opts) => request("POST", url, body, opts);

  // ======================================================================
  // 3. Movimento: View Transitions com fallback
  // ======================================================================
  const supportsViewTransitions = typeof document.startViewTransition === "function";

  /** Reinicia a animação de entrada (fallback quando não há View Transitions). */
  function playEnter(el) {
    if (prefersReducedMotion()) return;
    el.classList.remove("is-entering");
    void el.offsetWidth; // reflow para reiniciar a animação
    el.classList.add("is-entering");
    const done = (e) => {
      if (e.target !== el) return;
      el.classList.remove("is-entering");
      el.removeEventListener("animationend", done);
    };
    el.addEventListener("animationend", done);
  }

  /**
   * Executa `update` (que muda o DOM) dentro de uma View Transition quando
   * disponível; senão executa direto e chama `fallback` (animação por classe).
   * `kind` seleciona qual elemento ganha view-transition-name (ver CSS).
   */
  function withTransition(kind, update, fallback) {
    if (!supportsViewTransitions || prefersReducedMotion()) {
      update();
      if (fallback) fallback();
      return;
    }
    rootEl.dataset.vt = kind;
    const clear = () => { if (rootEl.dataset.vt === kind) delete rootEl.dataset.vt; };
    try {
      const t = document.startViewTransition(() => { update(); });
      t.finished.then(clear, clear);
    } catch (e) {
      clear();
      update();
      if (fallback) fallback();
    }
  }

  // ======================================================================
  // 4. Toasts (aria-live)
  // ======================================================================
  const toastHost = $("toasts");
  const TOAST_ICON = { success: "check", error: "alert", warn: "alert", info: "info" };
  const TOAST_TIME = { success: 3800, info: 4200, warn: 6000, error: 7500 };
  const TOAST_MAX = 3;

  function dismissToast(el) {
    if (el.dataset.leaving) return;
    el.dataset.leaving = "1";
    clearTimeout(Number(el.dataset.timer));
    el.classList.remove("is-in");
    el.classList.add("is-out");
    const remove = () => el.remove();
    el.addEventListener("transitionend", remove, { once: true });
    setTimeout(remove, 500); // garantia (ex.: movimento reduzido)
  }

  /**
   * Mostra um aviso. kind: success | error | warn | info.
   * opts.silent = true evita leitura duplicada por leitores de tela
   * (quando a mesma informação já está numa região aria-live).
   */
  function toast(message, kind, opts) {
    if (authLocked) return; // porta fechada: erros de rede/sessão não devem aparecer por cima da tela de PIN
    const k = TOAST_ICON[kind] ? kind : "info";
    const o = opts || {};
    const text = truncate(String(message), 220);
    // não empilha avisos idênticos
    for (const existing of toastHost.children) {
      if (existing.dataset.msg === text && existing.dataset.kind === k && !existing.dataset.leaving) {
        dismissToast(existing);
      }
    }
    const live = Array.from(toastHost.children).filter((t) => !t.dataset.leaving);
    while (live.length >= TOAST_MAX) dismissToast(live.shift());

    const el = document.createElement("div");
    el.className = "toast toast--" + k;
    el.dataset.msg = text;
    el.dataset.kind = k;
    if (o.silent) el.setAttribute("aria-hidden", "true");
    const life = o.duration || TOAST_TIME[k];
    el.style.setProperty("--life", life + "ms");
    const msg = document.createElement("span");
    msg.className = "toast__msg";
    msg.textContent = text;
    el.append(makeIcon(TOAST_ICON[k]), msg);
    // ação opcional (botão de texto dentro do aviso): { label, onClick }
    if (o.action && typeof o.action.onClick === "function") {
      const act = document.createElement("button");
      act.type = "button";
      act.className = "toast__action";
      act.textContent = String(o.action.label || "Abrir");
      act.addEventListener("click", (e) => {
        e.stopPropagation();
        dismissToast(el);
        o.action.onClick();
      });
      el.appendChild(act);
    }
    el.addEventListener("click", () => dismissToast(el));
    toastHost.appendChild(el);
    void el.offsetWidth; // reflow: garante a transição de entrada
    el.classList.add("is-in");
    el.dataset.timer = String(setTimeout(() => dismissToast(el), life));
  }

  // ======================================================================
  // 5. Agendador de polling único
  // ======================================================================
  /**
   * Um único setTimeout aponta para a próxima tarefa vencida.
   * - tarefas pausam quando document.hidden, EXCETO as marcadas `always`;
   * - `enabled()` permite desligar tarefas conforme o contexto da tela;
   * - ao voltar à aba (wake) tudo que está ativo roda imediatamente.
   */
  const scheduler = (function () {
    const tasks = new Map();
    let timer = 0;
    const isActive = (t) => t.enabled() && (t.always || !document.hidden);

    function plan() {
      if (timer) { clearTimeout(timer); timer = 0; }
      let next = Infinity;
      tasks.forEach((t) => {
        if (!t.running && isActive(t) && t.due < next) next = t.due;
      });
      if (next !== Infinity) timer = setTimeout(run, Math.max(0, next - Date.now()));
    }

    async function exec(t) {
      t.running = true;
      t.kicked = false;
      try { await t.fn(); } catch (e) { /* cada tarefa trata o próprio erro */ }
      t.running = false;
      t.last = Date.now();
      // se pediram kick() durante a execução, roda de novo já (não perde o pedido)
      t.due = t.kicked ? t.last : t.last + t.every;
      t.kicked = false;
      plan();
    }

    function run() {
      timer = 0;
      const now = Date.now();
      tasks.forEach((t) => {
        if (!t.running && isActive(t) && t.due <= now) exec(t);
      });
      plan();
    }

    return {
      add(name, fn, every, opts) {
        const o = opts || {};
        tasks.set(name, {
          fn, every,
          enabled: o.enabled || (() => true),
          always: !!o.always,
          due: Date.now() + (o.immediate ? 0 : every),
          last: 0,
          running: false,
          kicked: false,
        });
        plan();
      },
      /** Roda a tarefa o quanto antes (se estiver ativa). */
      kick(name) {
        const t = tasks.get(name);
        if (!t) return;
        t.kicked = true;
        t.due = Date.now();
        plan();
      },
      /** Remove todas as tarefas (porta de PIN fechou): nada mais roda. */
      clear() {
        if (timer) { clearTimeout(timer); timer = 0; }
        tasks.clear();
      },
      /** v2.8: remove todas as tarefas menos as listadas (porta fechou com o Tocador da loja tocando). */
      keepOnly(names) {
        tasks.forEach((t, name) => { if (!names.includes(name)) tasks.delete(name); });
        plan();
      },
      /** Reavalia o que está ativo (após mudar de aba/fonte/modo). */
      refresh: plan,
      /** Aba voltou a ficar visível: refresh imediato de tudo que está ativo. */
      wake() {
        const now = Date.now();
        // só antecipa tarefas que não rodaram há pouco (evita rajadas ao trocar de aba)
        tasks.forEach((t) => {
          if (isActive(t) && now - t.last > Math.min(t.every / 2, 2000)) t.due = Math.min(t.due, now);
        });
        plan();
      },
    };
  })();

  // ======================================================================
  // 6. Componentes genéricos (radiogroup/tabs, faders)
  // ======================================================================
  /**
   * Radiogroup/tablist acessível: roving tabindex, setas/Home/End,
   * aria-checked (radio) ou aria-selected (tab). O indicador deslizante é
   * feito no CSS a partir das variáveis --idx e --n.
   */
  function initGroup(container, config) {
    const role = config.role === "tab" ? "tab" : "radio";
    const attr = role === "tab" ? "aria-selected" : "aria-checked";
    const options = Array.from(container.querySelectorAll("[data-value]"));
    let current = null;
    container.style.setProperty("--n", String(options.length));

    function set(value, silent) {
      let idx = options.findIndex((o) => o.dataset.value === value);
      if (idx < 0) idx = 0;
      options.forEach((o, i) => {
        const on = i === idx;
        o.setAttribute(attr, String(on));
        o.tabIndex = on ? 0 : -1;
      });
      container.style.setProperty("--idx", String(idx));
      const changed = current !== options[idx].dataset.value;
      current = options[idx].dataset.value;
      if (changed && !silent && config.onSelect) config.onSelect(current);
    }

    container.addEventListener("click", (e) => {
      const opt = e.target.closest("[data-value]");
      if (!opt || !container.contains(opt)) return;
      set(opt.dataset.value);
    });

    container.addEventListener("keydown", (e) => {
      const idx = options.findIndex((o) => o === document.activeElement);
      if (idx < 0) return;
      let target = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") target = (idx + 1) % options.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") target = (idx - 1 + options.length) % options.length;
      else if (e.key === "Home") target = 0;
      else if (e.key === "End") target = options.length - 1;
      if (target < 0) return;
      e.preventDefault();
      options[target].focus();
      set(options[target].dataset.value);
    });

    return { set, get value() { return current; } };
  }

  /**
   * v2.8.7: duas travas de volume (voz, aviso, áudios agendados, música): em 50 (amarela) e em VOL_TETO = 70 (vermelha).
   * Voz/aviso/agendado são só do ADM; a música é de quem já mexe nela (gerente e ADM). Todos têm max 100.
   */
  const VOL_TETO = 70;
  const VOL_MAX = 100;

  /** Pinta o trecho preenchido do fader (variáveis CSS --from/--to). */
  function paintRange(input, bipolar) {
    const min = Number(input.min);
    const max = Number(input.max);
    const pct = ((Number(input.value) - min) / (max - min)) * 100;
    const from = bipolar ? Math.min(50, pct) : 0;
    const to = bipolar ? Math.max(50, pct) : pct;
    input.style.setProperty("--from", from.toFixed(1) + "%");
    input.style.setProperty("--to", to.toFixed(1) + "%");
  }

  /**
   * Slider de volume: throttle de ~600 ms durante o arraste + envio final no
   * "change". `set()` (vindo do servidor) é ignorado enquanto o usuário
   * arrasta ou acabou de mexer — assim o slider nunca "pula" sob o dedo.
   */
  function bindVolume(input, output, send, avisoEl) {
    let dragging = false;
    let lastTouch = 0;
    // v2.8.7: nunca passa do `max` do input (100). Com `avisoEl`, usa a MESMA trava da Voz da loja
    // (volTravaNova/volTravaInput/volAvisoAtualizar, definidas mais abaixo; só rodam depois de tudo carregado).
    const trava = avisoEl ? volTravaNova() : null;
    const maxDe = () => (Number.isFinite(Number(input.max)) && Number(input.max) > 0 ? Number(input.max) : VOL_MAX);
    const read = () => clamp(Math.round(Number(input.value) || 0), 0, maxDe());
    const aviso = () => { if (trava) volAvisoAtualizar(input, avisoEl, trava); };
    const paint = () => { paintRange(input, false); setText(output, read() + "%"); aviso(); };
    const touch = () => { lastTouch = performance.now(); };
    const sendLive = throttle((v) => send(v, false), 600);
    const endDrag = () => { dragging = false; touch(); };
    if (trava) { volTravaGestos(input, trava); trava.atualizar = aviso; }

    input.addEventListener("pointerdown", () => { dragging = true; touch(); });
    input.addEventListener("pointerup", endDrag);
    input.addEventListener("pointercancel", endDrag);
    input.addEventListener("blur", () => { dragging = false; });
    input.addEventListener("input", () => { touch(); if (trava) volTravaInput(input, trava); paint(); sendLive(read()); });
    input.addEventListener("change", () => { touch(); sendLive.cancel(); send(read(), true); });
    paint();

    return {
      get: read,
      set(value) {
        if (!isNum(value) || dragging || performance.now() - lastTouch < 2500) return;
        const n = clamp(Math.round(value), 0, maxDe());
        if (trava) volTravaLiberarAte(trava, n); // já veio acima de uma trava: como está (com o aviso)
        if (read() === n && input.value === String(n)) return;
        input.value = String(n);
        paint();
      },
      /** Define sem respeitar o arraste (inicialização). */
      force(value) {
        input.value = String(clamp(Math.round(value), 0, maxDe()));
        if (trava) volTravaLiberarAte(trava, Number(input.value));
        paint();
      },
    };
  }

  /** Botão play/pause: troca ícone e rótulo só quando o estado muda. */
  function playToggle(button, useEl) {
    let last = null;
    return {
      set(playing) {
        const p = !!playing;
        if (p === last) return;
        last = p;
        useEl.setAttribute("href", p ? "#i-pause" : "#i-play");
        button.setAttribute("aria-label", p ? "Pausar" : "Tocar");
        button.classList.toggle("is-playing", p);
      },
      get playing() { return !!last; },
    };
  }

  function setLamp(bulb, state) {
    bulb.classList.toggle("is-lit", state === "on");
    bulb.classList.toggle("is-alert", state === "alert");
  }

  // ======================================================================
  // 7. Elementos
  // ======================================================================
  // topo
  const lampInternetBulb = $("lamp-internet-bulb");
  const lampInternetLabel = $("lamp-internet-label");
  // abas
  const tabbar = $("tabbar");
  const panelAnnounce = $("panel-announce");
  const panelMusic = $("panel-music");
  const panelProg = $("panel-prog");
  const panelEq = $("panel-eq"); // v2.8.13: equalização da voz (só ADM)
  const tabEq = $("tab-eq");
  // anúncio
  const engineSwitch = $("engine-switch");
  const voiceSelect = $("voice-select");
  const speedRange = $("speed-range");
  const speedValue = $("speed-value");
  const quickMessages = $("quick-messages");
  const messageText = $("message-text");
  const charCount = $("char-count");
  const btnAnnounce = $("btn-announce");
  const btnAnnounceLabel = $("btn-announce-label");
  const btnTest = $("btn-test");
  const viz = $("viz");
  const announceStatus = $("announce-status");
  const historyList = $("history-list");
  const btnHistoryClear = $("btn-history-clear");
  // música
  const sourceSwitch = $("source-switch");
  const paneSpotify = $("pane-spotify");
  const paneYoutube = $("pane-youtube");
  // spotify
  const lampSpotifyBulb = $("lamp-spotify-bulb");
  const lampSpotifyLabel = $("lamp-spotify-label");
  const spotifyLoading = $("spotify-loading");
  const spotifyDisconnected = $("spotify-disconnected");
  const spotifyConnected = $("spotify-connected");
  const btnSpotifyConnect = $("btn-spotify-connect");
  const spotifyDeviceSelect = $("spotify-device-select");
  const btnSpotifyRefreshDevices = $("btn-spotify-refresh-devices");
  const spotifyDeviceHint = $("spotify-device-hint");
  const spotifyCover = $("spotify-cover");
  const spotifyCoverImg = $("spotify-cover-img");
  const spotifyNowPlaying = $("spotify-now-playing");
  const spotifyNpArtists = $("spotify-np-artists");
  const spotifyNpDevice = $("spotify-np-device");
  const spotifyTimeElapsed = $("spotify-time-elapsed");
  const spotifyTimeTotal = $("spotify-time-total");
  const spotifyProgress = $("spotify-progress");
  const spotifyProgressFill = $("spotify-progress-fill");
  const spotifySearch = $("spotify-search");
  const btnSpotifySearch = $("btn-spotify-search");
  const spotifyResults = $("spotify-results");
  const btnSpotifyPrev = $("btn-spotify-prev");
  const btnSpotifyPlay = $("btn-spotify-play");
  const btnSpotifyNext = $("btn-spotify-next");
  const spotifyPlayIcon = $("spotify-play-icon");
  const spotifyVolume = $("spotify-volume");
  const spotifyVolumeOut = $("spotify-volume-out");
  const spotifyVolumeCorrigido = $("spotify-volume-corrigido");
  const spotifyNpCard = spotifyNowPlaying.closest(".np");
  // youtube
  const lampYoutubeBulb = $("lamp-youtube-bulb");
  const lampYoutubeLabel = $("lamp-youtube-label");
  const youtubeModeSwitch = $("youtube-mode-switch");
  const youtubeLink = $("youtube-link");
  const btnYoutubeLoad = $("btn-youtube-load");
  const ytScreen = $("yt-screen");
  const youtubeNpState = $("youtube-np-state");
  const youtubeNowPlaying = $("youtube-now-playing");
  const btnYoutubePrev = $("btn-youtube-prev");
  const btnYoutubePlay = $("btn-youtube-play");
  const btnYoutubeNext = $("btn-youtube-next");
  const youtubePlayIcon = $("youtube-play-icon");
  const youtubeVolume = $("youtube-volume");
  const youtubeVolumeOut = $("youtube-volume-out");
  const youtubeNpCard = youtubeNowPlaying.closest(".np");
  // configurações
  const btnSettings = $("btn-settings");
  const settingsDialog = $("settings-dialog");
  const settingsForm = $("settings-form");
  const settingsClientId = $("settings-client-id");
  const settingsClientSecret = $("settings-client-secret");
  const settingsRedirectUri = $("settings-redirect-uri");
  const btnCopyUri = $("btn-copy-uri");
  const settingsError = $("settings-error");
  const settingsWarn = $("settings-warn");
  const settingsWarnText = $("settings-warn-text");
  const btnSettingsSave = $("btn-settings-save");
  const btnSettingsCancel = $("btn-settings-cancel");
  // acesso por PIN: porta de entrada
  const gate = $("gate");
  const appEl = document.querySelector(".app");
  const gatePinView = $("gate-pin");
  const gateOffView = $("gate-off");
  const gatePinForm = $("gate-pin-form");
  const gatePinBox = $("gate-pin-box");
  const gatePinInput = $("gate-pin-input");
  const gatePinMsg = $("gate-pin-msg");
  const gateTunnel = $("gate-tunnel");
  const segLiberarBox = $("seg-liberar-box");
  const segZerar = $("seg-zerar");
  const segRemovidos = $("seg-removidos");
  const segRemovidosText = $("seg-removidos-text");
  const btnSegRemovidos = $("btn-seg-removidos");
  const gatePinCount = $("gate-pin-count");
  const btnGateLogin = $("btn-gate-login");
  const gateOffTitle = $("gate-off-title");
  const gateOffText = $("gate-off-text");
  const btnGateRetry = $("btn-gate-retry");
  const gateDownView = $("gate-down");
  const gateDownTitle = $("gate-down-title");
  const gateAutoplay = $("gate-autoplay");
  // entrar com usuário e senha (v2.8)
  const gateLoginView = $("gate-login");
  const gateLoginForm = $("gate-login-form");
  const gateUser = $("gate-user");
  const gatePass = $("gate-pass");
  const gateUserBox = $("gate-user-box");
  const gatePassBox = $("gate-pass-box");
  const gateLoginMsg = $("gate-login-msg");
  const gateLoginCount = $("gate-login-count");
  const btnGateEntrar = $("btn-gate-entrar");
  const gatePcHint = $("gate-pc-hint"); // v2.8 (P5)
  // contas indisponíveis (v2.8, P7)
  const gateContasView = $("gate-contas");
  const gateContasTitle = $("gate-contas-title");
  const gateContasText = $("gate-contas-text");
  const gateContasMusica = $("gate-contas-musica");
  const btnGateContasRetry = $("btn-gate-contas-retry");
  // conta logada, convite do 1º ADM e diálogos (v2.8)
  const contaBar = $("conta-bar");
  const contaAvatar = $("conta-avatar");
  const contaNome = $("conta-nome");
  const contaFuncao = $("conta-funcao");
  const btnContaSenha = $("btn-conta-senha");
  const btnContaSair = $("btn-conta-sair");
  const btnContaTodos = $("btn-conta-todos"); // v2.8 (P4)
  const todosDialog = $("todos-dialog");
  const todosError = $("todos-error");
  const btnTodosCancel = $("btn-todos-cancel");
  const btnTodosConfirm = $("btn-todos-confirm");
  const admConvite = $("adm-convite");
  const btnAdmConvite = $("btn-adm-convite");
  const btnAdmConviteDepois = $("btn-adm-convite-depois");
  const admDialog = $("adm-dialog");
  const admForm = $("adm-form");
  const admNome = $("adm-nome");
  const admFuncao = $("adm-funcao");
  const admUsuario = $("adm-usuario");
  const admSenha = $("adm-senha");
  const admSenha2 = $("adm-senha2");
  const admError = $("adm-error");
  const btnAdmSave = $("btn-adm-save");
  const btnAdmCancel = $("btn-adm-cancel");
  const senhaDialog = $("senha-dialog");
  const senhaForm = $("senha-form");
  const senhaUsuario = $("senha-usuario");
  const senhaAtual = $("senha-atual");
  const senhaNova = $("senha-nova");
  const senhaNova2 = $("senha-nova2");
  const senhaError = $("senha-error");
  const btnSenhaSave = $("btn-senha-save");
  const btnSenhaCancel = $("btn-senha-cancel");
  const netContas = $("net-contas");
  const btnNetCriarAdm = $("btn-net-criar-adm");
  const pinCampos = $("pin-campos");
  const revokeHint = $("revoke-hint");
  const revokeRevHost = $("revoke-rev"); // v2.8 (P2): opções de revisão (só modo PIN)
  // desligar pelo painel (v2.5)
  const btnPower = $("btn-power");
  const powerDialog = $("power-dialog");
  const powerError = $("power-error");
  const btnPowerCancel = $("btn-power-cancel");
  const btnPowerConfirm = $("btn-power-confirm");
  const powerTeste = $("power-teste");
  // acesso por PIN: configurações
  const netSection = $("net-section");
  const netLocal = $("net-local");
  const netRemote = $("net-remote");
  const netState = $("net-state");
  const pinForm = $("pin-form");
  const pinNew = $("pin-new");
  const pinConfirm = $("pin-confirm");
  const pinError = $("pin-error");
  const btnPinSave = $("btn-pin-save");
  const btnPinDisable = $("btn-pin-disable");
  const pinDisableConfirm = $("pin-disable-confirm");
  const btnPinDisableYes = $("btn-pin-disable-yes");
  const btnPinDisableNo = $("btn-pin-disable-no");
  const btnLogout = $("btn-logout");
  const netRevokeRow = $("net-revoke-row");
  const btnRevoke = $("btn-revoke");
  const revokeConfirm = $("revoke-confirm");
  const btnRevokeYes = $("btn-revoke-yes");
  const btnRevokeNo = $("btn-revoke-no");
  const pinChangeConfirm = $("pin-change-confirm");
  const btnPinChangeYes = $("btn-pin-change-yes");
  const btnPinChangeNo = $("btn-pin-change-no");
  // segurança (v2.7.1)
  const settingsDot = $("settings-dot");
  const segSection = $("seg-section");
  const segTitle = $("seg-title");
  const segState = $("seg-state");
  const segAlerts = $("seg-alerts");
  const segLoginsBlock = $("seg-logins-block");
  const segLogins = $("seg-logins");
  const segLoginsEmpty = $("seg-logins-empty");
  const btnSegVisto = $("btn-seg-visto");
  const btnSegLiberar = $("btn-seg-liberar");
  const segError = $("seg-error");
  const segRemotosHint = $("seg-remotos-hint");
  const segRemotosEmpty = $("seg-remotos-empty");
  const segRemotos = $("seg-remotos");
  const btnSegAprovarTudo = $("btn-seg-aprovar-tudo");
  // desconectar o Spotify (v2.7.1)
  const btnSpDisc = $("btn-sp-disc");
  const spDiscConfirm = $("sp-disc-confirm");
  const spDiscCreds = $("sp-disc-creds");
  const spDiscError = $("sp-disc-error");
  const btnSpDiscYes = $("btn-sp-disc-yes");
  const btnSpDiscNo = $("btn-sp-disc-no");
  const spotifyRemoteNote = $("spotify-remote-note");
  const spotifyFields = $("spotify-fields");
  const redirectHint = $("redirect-hint");
  // contas e histórico de anúncios (v2.8 B8)
  const contasSection = $("contas-section");
  const contasCount = $("contas-count");
  const btnContaNova = $("btn-conta-nova");
  const btnContasAtualizar = $("btn-contas-atualizar");
  const contasBuscaField = $("contas-busca-field");
  const contasBusca = $("contas-busca");
  const contasLoading = $("contas-loading");
  const contasList = $("contas-list");
  const contasEmpty = $("contas-empty");
  const contasError = $("contas-error");
  const contasStatus = $("contas-status");
  const contaDialog = $("conta-dialog");
  const contaForm = $("conta-form");
  const cfTitle = $("cf-dlg-title");
  const cfLead = $("cf-dlg-lead");
  const cfNome = $("cf-nome");
  const cfFuncao = $("cf-funcao");
  const cfUsuarioField = $("cf-usuario-field");
  const cfUsuario = $("cf-usuario");
  const cfUsuarioFixo = $("cf-usuario-fixo");
  const cfUsuarioFixoV = $("cf-usuario-fixo-v");
  const cfPerfil = $("cf-perfil");
  const cfPerfilHint = $("cf-perfil-hint");
  const cfSenhaCampos = $("cf-senha-campos");
  const cfSenha = $("cf-senha");
  const cfSenha2 = $("cf-senha2");
  const cfSenhaHint = $("cf-senha-hint");
  const cfExtra = $("cf-extra");
  const btnContaDefinirSenha = $("btn-conta-definir-senha");
  const btnContaDesativar = $("btn-conta-desativar");
  const btnContaReativar = $("btn-conta-reativar");
  const cfError = $("cf-error");
  const btnContaCancel = $("btn-conta-cancel");
  const btnContaSave = $("btn-conta-save");
  const btnContaSaveLabel = $("btn-conta-save-label");
  const csenhaDialog = $("csenha-dialog");
  const csenhaForm = $("csenha-form");
  const csenhaText = $("csenha-text");
  const csenhaNova = $("csenha-nova");
  const csenhaNova2 = $("csenha-nova2");
  const csenhaError = $("csenha-error");
  const btnCsenhaCancel = $("btn-csenha-cancel");
  const btnCsenhaSave = $("btn-csenha-save");
  const cdesatDialog = $("cdesat-dialog");
  const cdesatTitle = $("cdesat-title");
  const cdesatError = $("cdesat-error");
  const btnCdesatCancel = $("btn-cdesat-cancel");
  const btnCdesatConfirm = $("btn-cdesat-confirm");
  const btnHistAbrir = $("btn-hist-abrir");
  const histDialog = $("hist-dialog");
  const histLead = $("hist-lead");
  const btnHistClose = $("btn-hist-close");
  const histFilters = $("hist-filters");
  const histQ = $("hist-q");
  const histContaField = $("hist-conta-field");
  const histConta = $("hist-conta");
  const histDe = $("hist-de");
  const histAte = $("hist-ate");
  const histSummary = $("hist-summary");
  const btnHistLimpar = $("btn-hist-limpar");
  const btnHistAtualizar = $("btn-hist-atualizar");
  const histError = $("hist-error");
  const histList = $("hist-list");
  const histEmpty = $("hist-empty");
  const btnHistMais = $("btn-hist-mais");

  // ======================================================================
  // 8. Estado de tela (aba ativa, fonte ativa) — usado pelos pollers
  // ======================================================================
  let activeTab = "announce";
  // v2.8: sem a capacidade "musica" a área de música nunca está "à vista" (os pollers dela não rodam)
  const musicVisible = () => pode("musica") && (!tabModeMQ.matches || activeTab === "music");

  // ======================================================================
  // 9. Status do servidor (lâmpada de internet) e vozes
  // ======================================================================
  function setInternet(state) {
    // state: true (online) | false (sem internet) | null (servidor inacessível)
    setLamp(lampInternetBulb, state === true ? "on" : "alert");
    setText(
      lampInternetLabel,
      state === true ? "Online" : state === false ? "Sem internet" : "Sem conexão"
    );
  }

  async function pollStatus() {
    try {
      const { data } = await getJSON("/api/status", { timeout: 5000 });
      setInternet(!!data.internet);
    } catch (e) {
      setInternet(null);
    }
  }

  // ======================================================================
  // 10. Abas (celular) — Anúncio | Música
  // ======================================================================
  const tabGroup = initGroup(tabbar, { role: "tab", onSelect: setTab });

  /** role=tabpanel só vale quando a barra de abas está visível (celular/tablet). */
  function syncTabSemantics() {
    const tabs = [[panelAnnounce, "tab-announce", "title-announce"], [panelMusic, "tab-music", "title-music"], [panelProg, "tab-prog", "title-prog"], [panelEq, "tab-eq", "title-eq"]];
    // v2.8: a barra some para o funcionário (uma aba só): aí os painéis não são tabpanel de nada
    const comAbas = tabModeMQ.matches && !tabbar.classList.contains("perm-off");
    tabs.forEach(([panel, tabId, titleId]) => {
      if (comAbas) {
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", tabId);
      } else {
        panel.removeAttribute("role");
        panel.setAttribute("aria-labelledby", titleId);
      }
    });
  }
  syncTabSemantics();
  tabModeMQ.addEventListener("change", syncTabSemantics);

  function setTab(name) {
    // v2.8: aba de uma área que o perfil não vê cai no Anúncio
    const next = (name === "music" && pode("musica")) || (name === "prog" && pode("programacao")) || (name === "eq" && podeVozVolume()) ? name : "announce";
    activeTab = next;
    const panels = { announce: panelAnnounce, music: panelMusic, prog: panelProg, eq: panelEq };
    const apply = () => {
      for (const key of Object.keys(panels)) panels[key].dataset.active = String(key === next);
      window.scrollTo({ top: 0, behavior: "auto" });
    };
    withTransition("tab", apply, () => playEnter(panels[next]));
    scheduler.refresh();
    scheduler.wake();
    ensureProgressLoop();
  }

  // ======================================================================
  // 10b. Tema (Claro / Escuro / Automático) — o estado vive em theme.js
  // ======================================================================
  /** Troca o tema com cross-fade (View Transitions) ou, sem suporte, com transição de cor por CSS. */
  function applyTheme(value) {
    if (!window.__tema) return; // theme.js não carregou: nada a fazer
    withTransition(
      "theme",
      () => window.__tema.set(value),
      () => {
        if (prefersReducedMotion()) return;
        rootEl.classList.add("theme-anim");
        setTimeout(() => rootEl.classList.remove("theme-anim"), 350);
      }
    );
  }
  const themeGroup = initGroup($("theme-switch"), { role: "radio", onSelect: applyTheme });
  themeGroup.set(window.__tema ? window.__tema.get() : "claro", true);

  // ======================================================================
  // 11. Anúncio: motor, voz, velocidade, mensagens, contador
  // ======================================================================
  // Voz da loja (v2.8): vale para TODOS os aparelhos e mora no servidor (GET/POST /api/voz).
  // O painel só espelha o estado salvo; cada mudança grava com debounce de 400 ms. Relê a cada minuto (outro
  // aparelho pode ter mudado) pelo agendador único, que pausa com a aba oculta e relê ao voltar para ela; a
  // releitura fica desligada enquanto houver mudança pendente ou gravando. Até a 1ª leitura dar certo os controles
  // ficam desabilitados (nada de gravar em cima de um estado que o painel ainda não conhece).
  const avisoSelect = $("aviso-select");
  const btnAvisoOuvir = $("btn-aviso-ouvir");
  const VOZ_POLL_MS = 60000;
  const VOZ_RETRY_MS = 5000; // leitura falhou: tenta de novo logo
  const LIMITE_RELER_MS = 10000; // segunda releitura depois de um resultado ambíguo
  const VOZ_RETRY_MAX_MS = 60000; // durante o estado incerto do limite: 5 s, 10 s, 20 s... até 60 s
  let vozRetryN = 0;
  let limiteReligando = false; // religar enviado e ainda sem resposta: o aviso vira "Confirmando…" até o servidor confirmar
  let limiteReler = false; // saiu de um incerto ambíguo: ainda falta UMA releitura atrasada (o GET pode ter passado na frente do POST)
  const VOZ_OUVIR_TIMEOUT_MS = 45000; // > espera do servidor pela thread de áudio: até 2 x 3 s + 0,6 s + 15 s = 21,6 s
  const VOZ_CAMPOS = ["motor", "voz", "velocidade", "aviso"];
  // aviso: o padrão de fábrica do servidor (AVISO_PADRAO, "microfone"); vale só até a 1ª leitura de /api/voz
  const voz = { motor: "auto", voz: "francisca", velocidade: 0, aviso: "microfone", aviso_volume: 30, voz_volume: 50, agendado_volume: 50, limitador: true, travar_gerentes: false, eq_grave: 0, eq_medio: 0, eq_agudo: 0, eq_reforco: 0, definida: true, carregada: false };
  // v2.8.4: volume da sineta (10..100, passo 10); só o ADM (capacidade aviso_volume; em modo PIN, só o PC das caixas)
  const avisoVolRange = $("aviso-volume-range");
  const avisoVolValue = $("aviso-volume-value");
  const avisoVolField = $("aviso-volume-field");
  const volumeValido = (n) => Number.isInteger(n) && n >= 10 && n <= VOL_MAX && n % 10 === 0;
  /** Quem vê e usa o controle: com contas, só quem tem a capacidade; em modo PIN, só o PC das caixas. */
  const podeAvisoVolume = () => (auth.modoContas ? auth.permissoes.includes("aviso_volume") : auth.supported && auth.local);
  // v2.8.5: volume da VOZ dos anúncios (10..100, passo 10, padrão 50); só o ADM (capacidade voz_volume; modo PIN: só o PC das caixas)
  const vozVolRange = $("voz-volume-range");
  const vozVolValue = $("voz-volume-value");
  const vozVolField = $("voz-volume-field");
  const podeVozVolume = () => (auth.modoContas ? auth.permissoes.includes("voz_volume") : auth.supported && auth.local);
  // v2.8.7: volume dos áudios agendados (10..100, passo 10, padrão 50; travas em 50 e 70); MESMA capacidade da voz (voz_volume)
  const agendadoVolRange = $("agendado-volume-range");
  const agendadoVolValue = $("agendado-volume-value");
  // v2.8.8: limitador da voz (bool, padrão ligado); MESMA capacidade da voz (voz_volume)
  const limitadorSwitch = $("limitador-switch");
  const limitadorAviso = $("limitador-aviso");
  const limitadorFalhas = $("limitador-falhas");
  // v2.8.10: trava da voz para gerentes (bool, padrão desligada); MESMA capacidade dos volumes (voz_volume)
  const travarSwitch = $("travar-switch");
  // v2.8.13: equalização da VOZ (grave/médio/agudo -12..+12 dB, reforço 0..+12 dB, passo 1); MESMA capacidade (voz_volume)
  const EQ_CAMPOS = {
    eq_grave: { range: $("eq-grave-range"), valor: $("eq-grave-value"), min: -12, max: 12 },
    eq_medio: { range: $("eq-medio-range"), valor: $("eq-medio-value"), min: -12, max: 12 },
    eq_agudo: { range: $("eq-agudo-range"), valor: $("eq-agudo-value"), min: -12, max: 12 },
    eq_reforco: { range: $("eq-reforco-range"), valor: $("eq-reforco-value"), min: 0, max: 12 },
  };
  const eqReset = $("btn-eq-reset");
  const eqLimitadorOff = $("eq-limitador-off");
  const limiteDialog = $("limite-dialog");
  const limiteError = $("limite-error");
  const btnLimiteCancel = $("btn-limite-cancel");
  const btnLimiteConfirm = $("btn-limite-confirm");
  const eqValido = (c, n) => Number.isInteger(n) && n >= EQ_CAMPOS[c].min && n <= EQ_CAMPOS[c].max;
  let limiteIncerto = false; // o POST do limite falhou de forma ambígua: o servidor pode ter aplicado; vale o aviso de perigo até a releitura confirmar
  const limitadorInfo = { falhas: 0, motivo: null }; // do nível de cima da resposta (só quem tem voz_volume)
  let vozTimer = null; // debounce da gravação
  let vozPend = {}; // mudanças do usuário ainda não enviadas
  let vozEnviando = null; // corpo do POST em andamento (null = nenhum)
  let vozSeq = 0; // sobe a cada gravação: uma leitura iniciada antes dela é descartada
  let vozFalhou = false; // o toast de leitura falha aparece uma vez por sequência de erros
  let vozRetry = 0;
  let vozOuvindo = false;

  /** Campos da equalização que o ADM está arrastando (input sem change/blur): nenhuma resposta do servidor mexe neles. */
  const eqArrastando = new Set();
  /** Gravação a caminho (debounce, pendente ou POST em andamento): a releitura periódica espera. */
  const vozOcupada = () => vozTimer !== null || vozEnviando !== null || Object.keys(vozPend).length > 0;
  /** O campo tem mudança do usuário que o servidor ainda não confirmou: nenhuma resposta o sobrescreve. */
  const vozCampoPendente = (c) => c in vozPend || (vozEnviando !== null && c in vozEnviando);

  const engineGroup = initGroup(engineSwitch, {
    role: "radio",
    onSelect: (engine) => {
      voiceSelect.disabled = !voz.carregada || engine === "offline"; // a voz escolhida só vale no motor online
      vozAgendar({ motor: engine });
    },
  });
  const engineOpts = Array.from(engineSwitch.querySelectorAll("[data-value]"));

  /** Liga/desliga os controles conforme o estado (antes da 1ª leitura: tudo desligado, inclusive o Ouvir). */
  function vozHabilitar() {
    const on = voz.carregada;
    engineOpts.forEach((b) => { b.disabled = !on; });
    voiceSelect.disabled = !on || engineGroup.value === "offline";
    speedRange.disabled = !on;
    avisoSelect.disabled = !on;
    avisoVolRange.disabled = !on || !podeAvisoVolume();
    vozVolRange.disabled = !on || !podeVozVolume();
    agendadoVolRange.disabled = !on || !podeVozVolume();
    limitadorSwitch.disabled = !on || !podeVozVolume();
    travarSwitch.disabled = !on || !podeVozVolume();
    eqHabilitar();
    btnAvisoOuvir.disabled = !on || vozOuvindo || !avisoSelect.value || avisoSelect.value === "nenhum";
  }
  vozHabilitar();

  /** v2.8.13: "+3 dB", "0 dB", "\u22124 dB" (sinal de menos tipográfico). */
  function eqTexto(n) {
    return (n > 0 ? "+" : n < 0 ? "\u2212" : "") + Math.abs(n) + " dB";
  }

  /** v2.8.13: atualiza o texto, o preenchimento e o valor lido pelo leitor de tela de um controle da equalização. */
  function eqRotulo(campo) {
    const c = EQ_CAMPOS[campo];
    const n = Number(c.range.value);
    setText(c.valor, eqTexto(n));
    c.range.setAttribute("aria-valuetext", eqTexto(n));
    paintRange(c.range, c.min < 0);
  }

  /** v2.8.13: controles só com estado carregado e permissão (o limite de segurança não os desabilita: a equalização vale com ou sem ele). */
  function eqHabilitar() {
    const on = voz.carregada && podeVozVolume();
    for (const campo of Object.keys(EQ_CAMPOS)) {
      EQ_CAMPOS[campo].range.disabled = !on;
      if (!on) eqArrastando.delete(campo); // desabilitado no meio do arraste: o blur pode não vir
    }
    eqReset.disabled = !on;
  }

  function updateSpeedLabel() {
    const v = Number(speedRange.value);
    setText(speedValue, (v > 0 ? "+" : "") + v + "%");
    paintRange(speedRange, true);
  }

  /** Reconstrói um <select> a partir de [{id,nome}] do servidor (createElement/textContent), mantendo a escolha. */
  function vozPreencher(sel, lista) {
    const sig = lista.map((o) => o.id + "\u0001" + o.nome).join("\u0002");
    if (sel.dataset.sig === sig) return; // nada mudou: não re-renderiza
    sel.dataset.sig = sig;
    const antes = sel.value;
    sel.replaceChildren(...lista.map((o) => {
      const opt = document.createElement("option");
      opt.value = o.id;
      opt.textContent = o.nome;
      return opt;
    }));
    if (lista.some((o) => o.id === antes)) sel.value = antes; // uma escolha pendente não se perde
  }

  function vozListaValida(v) {
    return Array.isArray(v) ? v.filter((o) => o && typeof o.id === "string" && typeof o.nome === "string").slice(0, 20) : [];
  }

  /**
   * Mostra no painel o que o servidor guardou (sem mexer se o valor não mudou). Campo com mudança pendente do
   * usuário (vozPend ou o POST em andamento) NÃO é reaplicado: a resposta antiga não desfaz o que ele acabou de mudar.
   */
  function vozAplicar(data) {
    const v = data && data.voz_loja;
    if (!v || typeof v !== "object") return false;
    const op = data.opcoes || {};
    const vozes = vozListaValida(op.vozes);
    const avisos = vozListaValida(op.avisos);
    if (vozes.length) vozPreencher(voiceSelect, vozes);
    if (avisos.length) vozPreencher(avisoSelect, avisos);
    if (ENGINES.includes(v.motor) && !vozCampoPendente("motor")) {
      voz.motor = v.motor;
      if (engineGroup.value !== v.motor) engineGroup.set(v.motor, true);
    }
    if (typeof v.voz === "string" && !vozCampoPendente("voz")) {
      voz.voz = vozAtual(v.voz);
      if (voiceSelect.value !== voz.voz) voiceSelect.value = voz.voz;
    }
    if (isNum(v.velocidade) && !vozCampoPendente("velocidade")) {
      voz.velocidade = clamp(Math.round(v.velocidade / 5) * 5, -50, 50);
      if (speedRange.value !== String(voz.velocidade)) speedRange.value = String(voz.velocidade);
    }
    if (typeof v.aviso === "string" && !vozCampoPendente("aviso")) {
      voz.aviso = v.aviso;
      if (avisoSelect.value !== v.aviso) avisoSelect.value = v.aviso;
    }
    if (volumeValido(v.aviso_volume) && !vozCampoPendente("aviso_volume")) {
      voz.aviso_volume = v.aviso_volume;
      if (avisoVolRange.value !== String(v.aviso_volume)) avisoVolRange.value = String(v.aviso_volume);
      volTravaLiberarAte(avisoVolTrava, v.aviso_volume);
    }
    if (volumeValido(v.voz_volume) && !vozCampoPendente("voz_volume")) {
      voz.voz_volume = v.voz_volume;
      if (vozVolRange.value !== String(v.voz_volume)) vozVolRange.value = String(v.voz_volume);
      volTravaLiberarAte(vozVolTrava, v.voz_volume);
    }
    if (volumeValido(v.agendado_volume) && !vozCampoPendente("agendado_volume")) {
      voz.agendado_volume = v.agendado_volume;
      if (agendadoVolRange.value !== String(v.agendado_volume)) agendadoVolRange.value = String(v.agendado_volume);
      volTravaLiberarAte(agendadoVolTrava, v.agendado_volume);
    }
    for (const campo of Object.keys(EQ_CAMPOS)) {
      if (eqValido(campo, v[campo]) && !vozCampoPendente(campo) && !eqArrastando.has(campo)) {
        voz[campo] = v[campo];
        if (EQ_CAMPOS[campo].range.value !== String(v[campo])) EQ_CAMPOS[campo].range.value = String(v[campo]);
      }
    }
    if (typeof v.limitador === "boolean" && !vozCampoPendente("limitador")) {
      voz.limitador = v.limitador;
      if (limiteIncerto && limiteReler) { limiteReler = false; setTimeout(() => scheduler.kick("voz"), LIMITE_RELER_MS); }
      limiteIncerto = false; // o servidor confirmou o estado real
      limiteReligando = false;
      vozRetryN = 0;
      if (limitadorSwitch.checked !== v.limitador) limitadorSwitch.checked = v.limitador;
    } else if (limiteIncerto && typeof v.limitador !== "boolean" && !podeVozVolume()) {
      limiteLimparIncerto(); // perfil sem acesso ao limite: nada a confirmar e nada a mexer
    }
    const tg = typeof v.travar_gerentes === "boolean" ? v.travar_gerentes : data.travar_gerentes;
    if (typeof tg === "boolean" && !vozCampoPendente("travar_gerentes")) {
      voz.travar_gerentes = tg;
      if (travarSwitch.checked !== tg) travarSwitch.checked = tg;
    }
    voz.definida = v.definida !== false;
    voz.carregada = true;
    vozHabilitar();
    updateSpeedLabel();
    updateAvisoVolLabel();
    updateVozVolLabel();
    updateAgendadoVolLabel();
    for (const campo of Object.keys(EQ_CAMPOS)) eqRotulo(campo);
    // falhas do limitador: chaves ausentes (sem a capacidade) = sem aviso
    const nf = data.limitador_falhas_hoje;
    limitadorInfo.falhas = Number.isInteger(nf) && nf > 0 ? nf : 0;
    limitadorInfo.motivo = typeof data.limitador_motivo === "string" ? data.limitador_motivo : null;
    updateLimitador();
    return true;
  }

  /**
   * Leitura falhou: avisa (uma vez por sequência de erros) e tenta de novo; a mudança do usuário fica. Antes da 1ª
   * leitura tenta a cada 5 s (os controles estão desligados); depois, a releitura de cada minuto já é a nova tentativa.
   */
  function vozFalhaLeitura() {
    if (!vozFalhou) {
      vozFalhou = true;
      toast("Não consegui ler a voz da loja; tentando de novo", "warn", { silent: true });
    }
    if (voz.carregada && !limiteIncerto) return;
    clearTimeout(vozRetry);
    const espera = limiteIncerto ? Math.min(VOZ_RETRY_MS * 2 ** vozRetryN, VOZ_RETRY_MAX_MS) : VOZ_RETRY_MS;
    if (limiteIncerto) vozRetryN++;
    vozRetry = setTimeout(() => { vozRetry = 0; scheduler.kick("voz"); }, espera);
  }

  /** Tarefa "voz" do agendador (início, a cada minuto e ao voltar para a aba). */
  async function vozCarregar() {
    if (limiteIncerto && !authLocked && (!pode("voz") || !podeVozVolume())) limiteLimparIncerto(); // o perfil perdeu o acesso ao limite
    if (authLocked || vozOcupada() || !pode("voz")) return; // gravando: a resposta do POST já traz o estado novo
    const seq = vozSeq;
    try {
      const { ok, data } = await getJSON("/api/voz", { timeout: 8000 });
      if (seq !== vozSeq) return; // uma gravação começou durante a leitura: vale a resposta dela
      if (ok && data.ok && vozAplicar(data)) {
        vozFalhou = false;
        vozMigrar();
        return;
      }
    } catch (e) {
      if (e && e.name === "AuthLockedError") return; // porta do PIN fechou: nada de tentar de novo
    }
    vozFalhaLeitura();
  }

  /** Migração única (v2.8): as preferências antigas deste navegador viram a voz da loja, só no PC da loja. */
  async function vozMigrar() {
    let raw = null;
    try { raw = window.localStorage.getItem(LS.prefs); } catch (e) { return; }
    if (raw === null) return;
    const apagar = () => { try { window.localStorage.removeItem(LS.prefs); } catch (e) { /* ignora */ } };
    if (voz.definida) { apagar(); return; } // a loja já tem voz: a chave antiga não serve mais
    if (!(auth.supported && auth.local)) return; // aparelho remoto nunca define a voz por migração
    if (!pode("voz")) return; // v2.8: só quem pode mudar a voz da loja (em modo PIN, todos) migra a escolha antiga
    if (vozOcupada()) return; // o usuário já está mudando a voz: a escolha dele vale mais que a antiga
    try {
      const p = JSON.parse(raw);
      const corpo = {};
      if (p && ENGINES.includes(p.engine)) corpo.motor = p.engine;
      if (p && VOICES.includes(vozAtual(p.voice))) corpo.voz = vozAtual(p.voice);
      if (p && isNum(p.speed)) corpo.velocidade = clamp(Math.round(p.speed / 5) * 5, -50, 50);
      // o aviso NUNCA vem das preferências antigas (não existia por aparelho): um id antigo/removido não é enviado;
      // o servidor já devolve o padrão ("microfone") para quem tinha um aviso que saiu da lista.
      if (Object.keys(corpo).length) {
        vozSeq++;
        vozEnviando = corpo;
        let resp = null;
        try { resp = await postJSON("/api/voz", corpo, { timeout: 8000 }); } finally { vozEnviando = null; }
        if (!(resp.ok && resp.data.ok)) return; // tenta de novo no próximo carregamento (403: nunca volta ao vozCarregar)
        vozAplicar(resp.data);
      }
      apagar();
    } catch (e) { /* preferências corrompidas ou sem rede: não migra */ }
  }

  // v2.8.10: o ADM travou a voz da loja para gerentes. O 403 "sem_permissao" já faz o request() reler o /api/auth/status
  // (permissoesReler, no máximo a cada 30 s) e o aplicarPermissoes() esconde o quadro; aqui só troca o texto do aviso.
  // Não há poll novo: o auth/status também é relido pelas rotinas de conta existentes.
  const VOZ_TRAVADA_MSG = "A voz da loja foi travada pelo administrador.";
  const vozTravadaPara403 = (r) => !!r && r.status === 403 && r.data && r.data.codigo === "sem_permissao" && !podeVozVolume();

  /** Junta as mudanças e grava 400 ms depois da última. */
  function vozAgendar(campos) {
    if (!voz.carregada) return;
    Object.assign(vozPend, campos);
    clearTimeout(vozTimer);
    vozTimer = setTimeout(vozGravar, 400);
  }

  /** Grava o que está pendente. Devolve true se gravou (ou não havia nada) e false se a gravação falhou ou foi adiada. */
  let vozGravacaoFalhou = false; // a última gravação falhou (inclusive uma disparada pelo timer enquanto o Ouvir espera)
  async function vozGravar() {
    vozTimer = null;
    if (vozEnviando !== null) { // um POST ainda não voltou: grava depois dele (um por vez, na ordem)
      vozTimer = setTimeout(vozGravar, 400);
      return false;
    }
    const corpo = vozPend;
    vozPend = {};
    if (!Object.keys(corpo).length) return true;
    vozSeq++;
    vozEnviando = corpo;
    let resp = null;
    let erroRede = false;
    try {
      resp = await postJSON("/api/voz", corpo, { timeout: 8000 });
    } catch (e) {
      erroRede = true;
    }
    vozEnviando = null; // antes de aplicar: os campos deste POST podem ser reaplicados com a resposta dele
    if (resp && resp.ok && resp.data.ok && vozAplicar(resp.data)) { vozGravacaoFalhou = false; return true; }
    vozGravacaoFalhou = true;
    if (erroRede) {
      toast("Erro de conexão: a voz da loja não foi salva.", "error", { silent: true });
    } else {
      const msg = resp.status === 429
        ? "Muitas mudanças seguidas. Espere um minuto e tente de novo."
        : vozTravadaPara403(resp) ? VOZ_TRAVADA_MSG
        : typeof resp.data.error === "string" && resp.data.error ? resp.data.error : "Não foi possível salvar a voz da loja.";
      toast(msg, "error", { silent: true });
    }
    // erro: volta ao que o servidor tem (os campos com mudança NOVA a caminho continuam como o usuário deixou)
    // v2.8: 403 "sem_permissao" não relê (o perfil não pode mudar a voz: nada de laço POST -> GET -> POST)
    if (!vozOcupada() && !(resp && resp.status === 403)) scheduler.kick("voz");
    // v2.8.4: o controle do volume volta ao último valor CONFIRMADO pelo servidor (vale também no 403, que não relê)
    if ("aviso_volume" in corpo && !vozCampoPendente("aviso_volume")) {
      avisoVolRange.value = String(voz.aviso_volume);
      volTravaLiberarAte(avisoVolTrava, voz.aviso_volume);
      updateAvisoVolLabel();
    }
    if ("voz_volume" in corpo && !vozCampoPendente("voz_volume")) {
      vozVolRange.value = String(voz.voz_volume);
      volTravaLiberarAte(vozVolTrava, voz.voz_volume);
      updateVozVolLabel();
    }
    if ("agendado_volume" in corpo && !vozCampoPendente("agendado_volume")) {
      agendadoVolRange.value = String(voz.agendado_volume);
      volTravaLiberarAte(agendadoVolTrava, voz.agendado_volume);
      updateAgendadoVolLabel();
    }
    // v2.8.13: os controles da equalização voltam ao último valor CONFIRMADO (vale também no 403, que não relê)
    for (const campo of Object.keys(EQ_CAMPOS)) {
      if (campo in corpo && !vozCampoPendente(campo)) {
        EQ_CAMPOS[campo].range.value = String(voz[campo]);
        eqRotulo(campo);
      }
    }
    // v2.8.8: o interruptor volta ao último valor CONFIRMADO (vale também no 403, que não relê)
    if ("limitador" in corpo && !vozCampoPendente("limitador")) {
      limitadorSwitch.checked = voz.limitador;
      limiteReligando = false;
      if (limiteRespostaAmbigua(resp)) limiteMarcarIncerto(); // o religar pode ter sido aplicado: não confia no valor antigo
      else updateLimitador();
    }
    // v2.8.10: a chave da trava volta ao último valor CONFIRMADO (rollback visual; vale também no 403)
    if ("travar_gerentes" in corpo && !vozCampoPendente("travar_gerentes")) travarSwitch.checked = voz.travar_gerentes;
    return false;
  }

  speedRange.addEventListener("input", updateSpeedLabel);
  speedRange.addEventListener("change", () => vozAgendar({ velocidade: clamp(Math.round(Number(speedRange.value) || 0), -50, 50) }));
  voiceSelect.addEventListener("change", () => vozAgendar({ voz: voiceSelect.value }));
  avisoSelect.addEventListener("change", () => {
    vozHabilitar();
    vozAgendar({ aviso: avisoSelect.value });
  });

  /**
   * v2.8.6/v2.8.7: aviso de recomendação/limite sob o controle e DUAS travas com a mesma lógica: em 50 (amarela) e em
   * VOL_TETO = 70 (vermelha). Acima de 70 liberado, o aviso vermelho fica fixo. Todos os perfis que mexem no volume têm max 100.
   */
  const VOL_TRAVA_MSG = "Acima de 50% pode forçar os amplificadores. Para subir mesmo assim, arraste de novo.";
  const VOL_TRAVA_MSG_70 = "Volume alto: confira se as luzinhas vermelhas (clip/peak) dos amplificadores e da mesa não estão acendendo. Para subir mesmo assim, arraste de novo.";
  // v2.8.10: a sineta tem a primeira trava em 30% (as demais continuam em 50%)
  const VOL_TRAVA_MSG_30 = "Acima de 30% a sineta pode forçar os amplificadores. Para subir mesmo assim, arraste de novo.";
  const AVISO_TRAVAS = [30, 70];
  const VOL_ACIMA_70_MSG = "Acima de 70%: fique de olho nas luzinhas vermelhas (clip) dos amplificadores e da mesa.";
  const VT = VolumeTrava; // static/volume-trava.js (lógica pura das travas; carregado antes deste arquivo)
  const VOL_TRAVA_JANELA_MS = VT.JANELA_MS;
  const volTravaNova = VT.nova;
  /** Valor que veio do servidor: fica como está (com o aviso) se passa de uma trava; abaixo dela a trava volta a valer. */
  const volTravaLiberarAte = VT.liberarAte;
  function volAvisoAtualizar(range, el, trava) {
    const n = Number(range.value);
    let msg = "";
    let nivel = "";
    if (trava.msg === VOL_TETO) {
      msg = VOL_TRAVA_MSG_70;
      nivel = "perigo";
    } else if (trava.msg) {
      msg = trava.msg === 30 ? VOL_TRAVA_MSG_30 : VOL_TRAVA_MSG;
      nivel = "atencao";
    } else if (n > VOL_TETO) {
      msg = VOL_ACIMA_70_MSG;
      nivel = "perigo";
    } else if (n > (trava.cuidadoAcima || 50)) { // a sineta avisa "Cuidado" a partir de 50% (acima de 40)
      msg = "Acima do recomendado. Confira se os amplificadores não distorcem.";
      nivel = "atencao";
    }
    el.classList.toggle("vol-aviso--atencao", nivel === "atencao");
    el.classList.toggle("vol-aviso--perigo", nivel === "perigo");
    if (el.textContent !== msg) setText(el, msg); // só mexe no DOM se mudou (leitor de tela não repete)
    el.hidden = msg === "";
  }
  /** Chamado no `input`: aplica VT.entrada ao valor do range e cuida do aviso (temporizador de 10 s). */
  function volTravaInput(range, trava) {
    const antes = Number(range.value);
    const depois = VT.entrada(trava, antes, Date.now());
    if (depois !== antes) range.value = String(depois);
    if (!trava.msg) return;
    // A4: a mensagem some sozinha quando a janela de 10 s acaba (só muda o DOM se ainda estiver à mostra)
    clearTimeout(trava.timer);
    trava.timer = setTimeout(() => {
      trava.timer = null;
      if (!trava.msg) return;
      trava.msg = 0;
      if (trava.atualizar) trava.atualizar();
    }, VOL_TRAVA_JANELA_MS);
  }
  /** Cada toque novo ou tecla de valor NOVA (sem `repeat`: tecla segurada não libera) é um gesto novo. */
  function volTravaGestos(range, trava) {
    range.addEventListener("pointerdown", () => VT.toqueGesto(trava));
    range.addEventListener("keydown", (e) => { VT.teclaGesto(trava, e.key, e.repeat); });
  }
  const avisoVolAviso = $("aviso-volume-aviso");
  const vozVolAviso = $("voz-volume-aviso");
  const avisoVolTrava = volTravaNova({ travas: AVISO_TRAVAS });
  avisoVolTrava.cuidadoAcima = 40;
  const vozVolTrava = volTravaNova();
  volTravaGestos(avisoVolRange, avisoVolTrava);
  volTravaGestos(vozVolRange, vozVolTrava);

  function updateAvisoVolLabel() {
    setText(avisoVolValue, avisoVolRange.value + "%");
    paintRange(avisoVolRange, false);
    volAvisoAtualizar(avisoVolRange, avisoVolAviso, avisoVolTrava);
  }
  avisoVolRange.addEventListener("input", () => { volTravaInput(avisoVolRange, avisoVolTrava); updateAvisoVolLabel(); });
  avisoVolRange.addEventListener("change", () => {
    const n = Number(avisoVolRange.value);
    // A3: só grava se mudou em relação ao confirmado (ou se há algo pendente deste campo a corrigir)
    if (volumeValido(n) && (n !== voz.aviso_volume || vozCampoPendente("aviso_volume"))) vozAgendar({ aviso_volume: n });
  });
  avisoVolTrava.atualizar = updateAvisoVolLabel;
  updateAvisoVolLabel();

  function updateVozVolLabel() {
    setText(vozVolValue, vozVolRange.value + "%");
    paintRange(vozVolRange, false);
    volAvisoAtualizar(vozVolRange, vozVolAviso, vozVolTrava);
  }
  vozVolRange.addEventListener("input", () => { volTravaInput(vozVolRange, vozVolTrava); updateVozVolLabel(); });
  vozVolRange.addEventListener("change", () => {
    const n = Number(vozVolRange.value);
    if (volumeValido(n) && (n !== voz.voz_volume || vozCampoPendente("voz_volume"))) vozAgendar({ voz_volume: n });
  });
  vozVolTrava.atualizar = updateVozVolLabel;
  updateVozVolLabel();

  // v2.8.7: volume dos áudios agendados (mesma trava; grava em /api/voz como os outros dois)
  const agendadoVolAviso = $("agendado-volume-aviso");
  const agendadoVolTrava = volTravaNova();
  volTravaGestos(agendadoVolRange, agendadoVolTrava);
  function updateAgendadoVolLabel() {
    setText(agendadoVolValue, agendadoVolRange.value + "%");
    paintRange(agendadoVolRange, false);
    volAvisoAtualizar(agendadoVolRange, agendadoVolAviso, agendadoVolTrava);
  }
  agendadoVolRange.addEventListener("input", () => { volTravaInput(agendadoVolRange, agendadoVolTrava); updateAgendadoVolLabel(); });
  agendadoVolRange.addEventListener("change", () => {
    const n = Number(agendadoVolRange.value);
    if (volumeValido(n) && (n !== voz.agendado_volume || vozCampoPendente("agendado_volume"))) vozAgendar({ agendado_volume: n });
  });
  agendadoVolTrava.atualizar = updateAgendadoVolLabel;
  updateAgendadoVolLabel();

  const LIMITE_INCERTO_MSG = "Confirmando o estado do limite de segurança… Até o Proclamare responder, trate o limite como possivelmente DESLIGADO: a voz pode distorcer e danificar os amplificadores.";
  const LIMITE_OFF_MSG = "Limite de segurança DESLIGADO: a voz pode distorcer e danificar os amplificadores. Ele volta sozinho quando o Proclamare reinicia.";

  /** v2.8.14: aviso vermelho fixo (bloco do limite e topo da aba Equalização) enquanto o limite de segurança está desligado. */
  function updateLimitador() {
    if (limiteIncerto && !vozCampoPendente("limitador")) limitadorSwitch.checked = false; // incerto = desmarcado (não afirma "ligado"); marcar religa
    const desligado = !limitadorSwitch.checked && !limiteIncerto && !limiteReligando;
    const confirmando = limiteIncerto || limiteReligando;
    const perigo = !limitadorSwitch.checked || confirmando;
    const msg = confirmando ? LIMITE_INCERTO_MSG : LIMITE_OFF_MSG;
    setText(limitadorAviso, perigo ? msg : "");
    limitadorAviso.hidden = !perigo;
    setText(eqLimitadorOff, perigo ? msg : "");
    eqLimitadorOff.hidden = !perigo;
    const n = limitadorInfo.falhas;
    const eqNeutra = !voz.eq_grave && !voz.eq_medio && !voz.eq_agudo && !voz.eq_reforco;
    const mostrar = n > 0 && (!desligado || !eqNeutra);
    const motivos = { formato: "formato de som da saída não suportado", canais: "saída com canais demais", sintese: "a voz do Windows não gerou o arquivo", erro: "erro inesperado" };
    const m = motivos[limitadorInfo.motivo];
    setText(limitadorFalhas, mostrar
      ? (desligado
        ? "O processamento da fala falhou em " + n + (n === 1 ? " fala" : " falas") + " hoje: a equalização não foi aplicada e a fala saiu como foi gerada."
        : "O limitador não conseguiu processar " + n + (n === 1 ? " fala" : " falas") + " hoje; " + (n === 1 ? "ela saiu" : "elas saíram") + " sem o corte de agudos.") + (m ? " Motivo: " + m + "." : "")
      : "");
    limitadorFalhas.hidden = !mostrar;
  }

  /**
   * v2.8.14: tirar o limite NUNCA sai do switch. Desmarcar só volta o switch para marcado e abre o diálogo; o POST
   * com confirmar_sem_limite vive só em confirmarSemLimite (botão "Sim, tirar o limite"). Religar vai direto.
   */
  let limiteBusy = false;

  function showLimiteError(text) {
    limiteError.hidden = !text;
    setText(limiteError, text || "");
  }

  function openLimiteDialog() {
    if (limiteDialog.open || authLocked) return;
    showLimiteError("");
    limiteDialog.showModal();
    btnLimiteCancel.focus(); // o padrão seguro é NÃO tirar o limite
  }

  function closeLimiteDialog() {
    if (limiteBusy) return;
    closeDialogAnimated(limiteDialog);
  }

  /** Espera a fila de gravação da voz esvaziar (a fila usa o vozGravar serializado); false se não esvaziou em 10 s. */
  async function limiteAguardarFila() {
    const fim = Date.now() + 10000;
    while (vozOcupada()) {
      if (Date.now() > fim) return false;
      await sleep(100);
    }
    return true;
  }

  /**
   * POST próprio e sozinho: a confirmação explícita nunca viaja junto com outros campos pendentes (vozPend) nem
   * pega carona num POST de outra mudança. Espera a fila esvaziar e ocupa vozEnviando como as demais gravações.
   */
  const LIMITE_AMBIGUO_MSG = "Não deu para confirmar se o limite de segurança foi alterado. Conferindo o estado real…";

  /** Só 400/401/403/429 são recusa CERTA do servidor; qualquer outra coisa (rede, timeout, 5xx, corpo vazio ou torto) pode ter sido aplicada. */
  const limiteRespostaAmbigua = (resp) => !resp || ![400, 401, 403, 429].includes(resp.status);

  /** Sai do estado incerto sem confirmação do servidor: só quando o usuário não vê nem mexe mais no limite (porta fechada, perfil sem acesso). */
  function limiteLimparIncerto() {
    if (!limiteIncerto && !limiteReligando) return;
    limiteIncerto = false;
    limiteReligando = false;
    limiteReler = false;
    vozRetryN = 0;
    limitadorSwitch.checked = voz.limitador;
    updateLimitador();
  }

  /** Estado desconhecido: o aviso de perigo fica visível e a releitura do servidor decide (vozAplicar limpa a marca). */
  function limiteMarcarIncerto() {
    if (authLocked) return; // porta fechada: o stopAll já limpou e ninguém vê o limite até o novo login (que relê)
    limiteIncerto = true;
    limiteReligando = false;
    limiteReler = true;
    vozRetryN = 0;
    updateLimitador();
    scheduler.kick("voz");
  }

  async function confirmarSemLimite() {
    if (limiteBusy || !voz.carregada || !podeVozVolume()) return; // interface; quem autoriza é o servidor
    limiteBusy = true;
    showLimiteError("");
    btnLimiteConfirm.classList.add("is-loading");
    btnLimiteConfirm.setAttribute("aria-disabled", "true");
    btnLimiteCancel.setAttribute("aria-disabled", "true");
    let fechar = false;
    try {
      delete vozPend.limitador; // um "religar" pendente não pode competir com o desligar confirmado
      limiteReligando = false;
      if (!(await limiteAguardarFila())) { showLimiteError("A voz da loja ainda está sendo salva. Tente de novo."); return; }
      const corpo = { limitador: false, confirmar_sem_limite: true };
      vozSeq++;
      vozEnviando = corpo;
      let resp = null;
      try {
        resp = await postJSON("/api/voz", corpo, { timeout: 8000 });
      } finally {
        vozEnviando = null;
      }
      if (resp.ok && resp.data.ok && vozAplicar(resp.data)) {
        fechar = true;
        return;
      }
      let msg = "Não foi possível tirar o limite. Tente de novo.";
      if (resp.status === 429) msg = "Muitas mudanças seguidas. Espere um minuto e tente de novo.";
      else if (vozTravadaPara403(resp)) msg = VOZ_TRAVADA_MSG;
      else if (resp.status === 403) msg = "Seu perfil não pode tirar o limite de segurança.";
      else if (resp.status === 400 && resp.data.erro === "confirmacao_necessaria") msg = "O Proclamare pediu a confirmação de novo. Tente outra vez.";
      else if (typeof resp.data.error === "string" && resp.data.error) msg = str(resp.data.error, 200);
      if (limiteRespostaAmbigua(resp)) { limiteMarcarIncerto(); msg = LIMITE_AMBIGUO_MSG; }
      toast(msg, "error", { silent: true });
      limitadorSwitch.checked = voz.limitador; // recusa certa (400/403/429): volta ao último estado CONFIRMADO
      updateLimitador();
      fechar = true;
      if (resp.status !== 403) scheduler.kick("voz");
    } catch (err) {
      if (err.name === "AuthLockedError") { fechar = true; return; }
      limiteMarcarIncerto(); // rede/timeout: o servidor pode ter aplicado o desligar
      toast(LIMITE_AMBIGUO_MSG, "error", { silent: true });
      fechar = true;
    } finally {
      limiteBusy = false;
      btnLimiteConfirm.classList.remove("is-loading");
      btnLimiteConfirm.removeAttribute("aria-disabled");
      btnLimiteCancel.removeAttribute("aria-disabled");
      if (fechar) closeDialogAnimated(limiteDialog);
    }
  }

  limitadorSwitch.addEventListener("change", () => {
    if (!limitadorSwitch.checked) {
      limitadorSwitch.checked = true; // nada muda até o "Sim" do diálogo
      openLimiteDialog();
      return;
    }
    if (limiteIncerto || voz.limitador !== true || vozCampoPendente("limitador")) { limiteReligando = true; vozAgendar({ limitador: true }); } // incerto: religar é sempre seguro, mesmo com voz.limitador === true
    updateLimitador();
  });
  btnLimiteCancel.addEventListener("click", closeLimiteDialog);
  btnLimiteConfirm.addEventListener("click", confirmarSemLimite);
  limiteDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeLimiteDialog(); });
  limiteDialog.addEventListener("close", () => { if (!limitadorSwitch.disabled) limitadorSwitch.focus(); });
  onBackdropClick(limiteDialog, closeLimiteDialog);
  updateLimitador();
  travarSwitch.addEventListener("change", () => {
    const b = travarSwitch.checked;
    if (b !== voz.travar_gerentes || vozCampoPendente("travar_gerentes")) vozAgendar({ travar_gerentes: b });
  });

  // v2.8.13: equalização. Grava ao SOLTAR o controle (change); vozAgendar junta tudo num POST 400 ms depois e o vozGravar
  // manda um por vez, então arrastar vários controles seguidos não estoura o limite de taxa.
  for (const campo of Object.keys(EQ_CAMPOS)) {
    const { range } = EQ_CAMPOS[campo];
    range.addEventListener("input", () => {
      eqArrastando.add(campo);
      eqRotulo(campo);
    });
    range.addEventListener("blur", () => {
      if (!eqArrastando.delete(campo)) return;
      if (eqValido(campo, voz[campo]) && !vozCampoPendente(campo)) {
        range.value = String(voz[campo]);
        eqRotulo(campo);
      }
    });
    range.addEventListener("change", () => {
      eqArrastando.delete(campo);
      const n = Number(range.value);
      if (eqValido(campo, n) && (n !== voz[campo] || vozCampoPendente(campo))) vozAgendar({ [campo]: n });
    });
    eqRotulo(campo);
  }
  eqReset.addEventListener("click", () => {
    const corpo = {};
    for (const campo of Object.keys(EQ_CAMPOS)) {
      EQ_CAMPOS[campo].range.value = "0";
      eqRotulo(campo);
      if (voz[campo] !== 0 || vozCampoPendente(campo)) corpo[campo] = 0;
    }
    if (Object.keys(corpo).length) vozAgendar(corpo);
  });

  /** "Ouvir" toca no volume GRAVADO: se há mudança pendente ou em andamento, grava antes (espera até ~10 s). */
  async function vozSalvarPendente() {
    vozGravacaoFalhou = false;
    if (vozTimer !== null) { clearTimeout(vozTimer); vozTimer = null; }
    for (let i = 0; i < 200 && (vozEnviando !== null || Object.keys(vozPend).length > 0); i++) {
      if (vozEnviando === null) { if (!(await vozGravar())) return false; } // falhou: o toast do erro já apareceu
      else await new Promise((r) => setTimeout(r, 50));
    }
    return !vozGravacaoFalhou && !vozOcupada();
  }

  btnAvisoOuvir.addEventListener("click", async () => {
    const aviso = avisoSelect.value;
    if (!voz.carregada || !aviso || aviso === "nenhum" || vozOuvindo) return;
    vozOuvindo = true;
    vozHabilitar();
    try {
      if (!(await vozSalvarPendente())) return; // não gravou: não toca (o toast do erro real já apareceu)
      const { ok, status, data } = await postJSON("/api/voz/ouvir", { aviso }, { timeout: VOZ_OUVIR_TIMEOUT_MS });
      if (!(ok && data.ok)) {
        const erro = typeof data.error === "string" && data.error ? data.error : "";
        if (status === 403 && data.codigo === "sem_permissao" && !podeVozVolume()) { // v2.8.10: voz travada para gerentes
          toast(VOZ_TRAVADA_MSG, "warn");
          return;
        }
        // 409: o servidor diz o quê (anúncio tocando, "Programação tocando: <nome>"...)
        const msg = status === 409 ? erro || "Já existe um anúncio tocando"
          : status === 429 ? "Muitos testes seguidos. Espere um minuto."
          : erro || "Não foi possível tocar o aviso.";
        toast(msg, status === 409 ? "info" : "error", { silent: true });
      }
    } catch (e) {
      toast(e && e.name === "TimeoutError" ? "O aviso demorou demais para tocar." : "Erro de conexão com o servidor.",
        "error", { silent: true });
    } finally {
      vozOuvindo = false;
      vozHabilitar();
    }
  });

  function updateCounter() {
    const len = messageText.value.length;
    setText(charCount, len + "/" + MAX_CHARS);
    charCount.classList.toggle("is-warn", len >= MAX_CHARS * 0.9 && len < MAX_CHARS);
    charCount.classList.toggle("is-full", len >= MAX_CHARS);
  }
  messageText.addEventListener("input", updateCounter);

  // Ctrl/Cmd + Enter anuncia
  messageText.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      doAnnounce(false);
    }
  });

  quickMessages.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip || !quickMessages.contains(chip)) return;
    useMessage(chip.dataset.msg || "", false);
  });

  /** Coloca um texto na caixa de mensagem, com um leve destaque visual. */
  function useMessage(text, focus) {
    messageText.value = text.slice(0, MAX_CHARS);
    updateCounter();
    const box = messageText.parentElement;
    box.classList.remove("is-flash");
    void box.offsetWidth;
    box.classList.add("is-flash");
    messageText.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    if (focus) messageText.focus({ preventScroll: true });
  }

  // ======================================================================
  // 11b. Mensagens prontas (v2.5): botões vindos do servidor + editor
  // ======================================================================
  // GET /api/mensagens -> {ok, versao, de_fabrica, mensagens:[{id,titulo,texto}]}.
  // Sem resposta válida, ficam os botões que já estão no HTML (os de fábrica).
  // O editor trabalha num RASCUNHO em memória e só envia tudo junto no "Salvar"
  // (POST /api/mensagens com a versão lida). Todo texto vai ao DOM só por
  // textContent/value; o servidor devolve as strings já limpas e o painel usa a resposta.
  const MSG_MAX = 24; // igual ao servidor
  const MSG_TITLE_MAX = 40;
  const MSG_TEXT_MAX = MAX_CHARS; // mesmo limite do anúncio digitado
  const MSG_POLL_MS = 60000; // outro aparelho pode ter editado: relê com calma
  const quickEmpty = $("quick-empty");
  const btnMsgsEdit = $("btn-msgs-edit");
  const msgsDialog = $("msgs-dialog");
  const msgsList = $("msgs-list");
  const msgsCount = $("msgs-count");
  const msgsLoading = $("msgs-loading");
  const msgsEmpty = $("msgs-empty");
  const msgsLimit = $("msgs-limit");
  const msgsError = $("msgs-error");
  const msgsErrorText = $("msgs-error-text");
  const btnMsgsReload = $("btn-msgs-reload");
  const btnMsgsKeep = $("btn-msgs-keep");
  const msgsUndo = $("msgs-undo");
  const msgsUndoText = $("msgs-undo-text");
  const btnMsgsUndo = $("btn-msgs-undo");
  const btnMsgsAdd = $("btn-msgs-add");
  const btnMsgsFactory = $("btn-msgs-factory");
  const msgsConfirm = $("msgs-confirm");
  const msgsConfirmTitle = $("msgs-confirm-title");
  const msgsConfirmText = $("msgs-confirm-text");
  const btnMsgsConfirmYes = $("btn-msgs-confirm-yes");
  const btnMsgsConfirmNo = $("btn-msgs-confirm-no");
  const msgsLive = $("msgs-live");
  const btnMsgsCancel = $("btn-msgs-cancel");
  const btnMsgsSave = $("btn-msgs-save");

  // Última lista conhecida do servidor
  const msgs = { loaded: false, versao: 0, deFabrica: true, items: [], sig: "" };

  /** Valida a resposta do servidor; devolve null se vier fora do formato. */
  function parseMessages(data) {
    if (!data || data.ok !== true || !Number.isInteger(data.versao) || !Array.isArray(data.mensagens)) return null;
    const items = [];
    for (const m of data.mensagens.slice(0, MSG_MAX)) {
      if (!m || typeof m.id !== "string" || typeof m.titulo !== "string" || typeof m.texto !== "string") return null;
      items.push({ id: m.id.slice(0, 40), titulo: m.titulo.slice(0, MSG_TITLE_MAX), texto: m.texto.slice(0, MSG_TEXT_MAX), autorNome: autorNomeLido(m.autor_nome) });
    }
    return { versao: data.versao, deFabrica: data.de_fabrica === true, items };
  }

  async function fetchMessages() {
    const r = await getJSON("/api/mensagens", { timeout: 8000 });
    const parsed = r.ok ? parseMessages(r.data) : null;
    if (!parsed) throw new Error("Resposta inesperada de /api/mensagens");
    return parsed;
  }

  function buildChip(m) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.msg = m.texto;
    b.title = truncate(m.texto, 160);
    const t = document.createElement("span");
    t.className = "chip__text";
    t.textContent = m.titulo;
    b.appendChild(t);
    return b;
  }

  /** Guarda a lista do servidor e repinta os botões — só se algo mudou. */
  function applyMessages(m) {
    // Resposta mais antiga que a já conhecida (um GET que estava em voo quando se salvou): ignora.
    if (msgs.loaded && m.versao < msgs.versao) return;
    msgs.loaded = true;
    msgs.versao = m.versao;
    msgs.deFabrica = m.deFabrica;
    msgs.items = m.items;
    btnMsgsEdit.hidden = false;
    const sig = m.versao + "|" + JSON.stringify(m.items);
    if (sig === msgs.sig) return;
    msgs.sig = sig;
    quickMessages.replaceChildren(...m.items.map(buildChip));
    quickMessages.hidden = m.items.length === 0;
    quickEmpty.hidden = m.items.length > 0;
    testeMontarSelect(); // v2.8.10: o seletor do teste das caixas usa a mesma lista
  }

  /** Relê em silêncio (início e a cada minuto): falhar mantém o que já está na tela. */
  async function refreshMessages() {
    if (msgsDialog.open || authLocked) return;
    try {
      const m = await fetchMessages();
      if (msgsDialog.open || authLocked) return; // o editor abriu enquanto a resposta vinha
      applyMessages(m);
    } catch (e) { /* mantém os botões atuais */ }
  }

  // ---- Limpeza e validação (espelham as regras do servidor; ele continua mandando) ----
  /** Tira caracteres de controle/invisíveis (menos ZWJ/ZWNJ dos emojis); `multiline` mantém a quebra de linha. */
  function cleanMsgText(raw, multiline) {
    let s = String(raw).replace(/\r\n?/g, "\n").replace(/\t/g, " ");
    if (!multiline) s = s.replace(/\n/g, " ");
    // Recusa controle (Cc), formato (Cf), substituto (Cs) e uso privado (Co), como o servidor; "Cn"
    // (ainda não atribuído) passa. ZWNJ (U+200C), ZWJ (U+200D) e a quebra de linha ficam.
    return s.replace(/(?![\u200C\u200D\n])[\p{Cc}\p{Cf}\p{Cs}\p{Co}]/gu, "").trim();
  }

  // ---- Rascunho do editor ----
  let draft = []; // [{key, id, titulo, texto, autorNome (só leitura; nunca vai no POST), errTitulo, errTexto, isNew}]
  let draftKey = 0;
  let draftBase = ""; // assinatura do rascunho recém-carregado (para saber se mudou)
  let draftVersao = 0; // versão do servidor sobre a qual o rascunho foi feito
  let draftRemoved = null; // último cartão removido (para "Desfazer")
  let msgsReady = false;
  let msgsBusy = false;
  let msgsSession = 0;
  let confirmYes = null;
  let confirmNo = null;
  // Rascunho sujo que o navegador fechou sem perguntar (Esc duas vezes no Chrome/Edge não deixa
  // cancelar o "cancel"): fica só na memória desta aba e é oferecido na próxima abertura.
  let pendingDraft = null; // {items: [{id, titulo, texto}], versao}
  let msgsLeaveClean = false; // true = o editor foi fechado de propósito (salvou, restaurou ou descartou)

  const draftSig = () => JSON.stringify(draft.map((d) => [d.id, d.titulo, d.texto]));
  const msgsDirty = () => msgsReady && draftSig() !== draftBase;

  function msgsAnnounce(text) {
    msgsLive.textContent = "";
    setTimeout(() => { msgsLive.textContent = text; }, 30);
  }

  function showMsgsError(text, withReload) {
    msgsError.hidden = !text;
    setText(msgsErrorText, text || "");
    btnMsgsReload.hidden = !(text && withReload);
    btnMsgsKeep.hidden = !(text && withReload);
  }

  function hideMsgsConfirm() {
    msgsConfirm.hidden = true;
    confirmYes = null;
    confirmNo = null;
  }

  function showMsgsConfirm(o) {
    setText(msgsConfirmTitle, o.title);
    setText(msgsConfirmText, o.text);
    setText(btnMsgsConfirmYes, o.yes);
    setText(btnMsgsConfirmNo, o.no);
    confirmYes = o.onYes;
    confirmNo = o.onNo || null;
    msgsConfirm.hidden = false;
    playEnter(msgsConfirm);
    (o.focusYes ? btnMsgsConfirmYes : btnMsgsConfirmNo).focus();
  }

  function setMsgsReady(on) {
    msgsReady = on;
    for (const b of [btnMsgsSave, btnMsgsAdd, btnMsgsFactory]) {
      if (on) b.removeAttribute("aria-disabled");
      else b.setAttribute("aria-disabled", "true");
    }
  }

  /** Contador "12/40": âmbar perto do limite, vermelho no limite. */
  function paintCounter(el, len, max) {
    setText(el, len + "/" + max);
    el.classList.toggle("is-warn", len >= max * 0.9 && len < max);
    el.classList.toggle("is-full", len >= max);
  }

  /** Um campo (rótulo + contador + controle + erro). */
  function buildMsgField(it, field) {
    const isText = field === "texto";
    const max = isText ? MSG_TEXT_MAX : MSG_TITLE_MAX;
    const id = "msg-" + field + "-" + it.key;
    const errId = id + "-erro";
    const wrap = document.createElement("div");
    wrap.className = "field";
    const head = document.createElement("div");
    head.className = "label label--split";
    const label = document.createElement("label");
    label.setAttribute("for", id);
    label.textContent = isText ? "Texto anunciado" : "Nome do botão";
    const counter = document.createElement("span");
    counter.className = "msg-card__counter";
    counter.dataset.counter = field;
    counter.setAttribute("aria-hidden", "true");
    paintCounter(counter, it[field].length, max);
    head.append(label, counter);

    let control;
    if (isText) {
      control = document.createElement("textarea");
      control.rows = 3;
      control.placeholder = "O que será falado nas caixas de som";
      control.spellcheck = true;
    } else {
      control = document.createElement("input");
      control.type = "text";
      control.autocomplete = "off";
      control.placeholder = "ex.: Promoção do dia";
    }
    control.id = id;
    control.value = it[field];
    control.maxLength = max;
    control.dataset.field = field;
    control.dataset.key = String(it.key);
    const err = document.createElement("p");
    err.className = "msg-card__error";
    err.id = errId;
    const msg = field === "texto" ? it.errTexto : it.errTitulo;
    err.hidden = !msg;
    err.textContent = msg || "";
    if (msg) {
      control.setAttribute("aria-invalid", "true");
      control.setAttribute("aria-describedby", errId);
    }
    wrap.append(head, isText ? control : wrapInput(control), err);
    return wrap;
  }

  function wrapInput(input) {
    const box = document.createElement("div");
    box.className = "input";
    box.appendChild(input);
    return box;
  }

  function buildToolButton(act, icon, label, disabled) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn--icon" + (act === "remove" ? " btn--remove" : "");
    b.dataset.act = act;
    b.setAttribute("aria-label", label);
    b.title = label.split(" ")[0];
    b.disabled = !!disabled;
    b.appendChild(makeIcon(icon));
    return b;
  }

  function buildMsgCard(it, i, n) {
    const li = document.createElement("li");
    li.className = "msg-card" + (it.isNew ? " is-new" : "");
    li.dataset.key = String(it.key);
    const head = document.createElement("div");
    head.className = "msg-card__head";
    const h = document.createElement("h3");
    h.className = "msg-card__title";
    h.id = "msg-h-" + it.key;
    h.textContent = "Mensagem " + (i + 1);
    const tools = document.createElement("div");
    tools.className = "msg-card__tools";
    const num = String(i + 1);
    tools.append(
      buildToolButton("up", "up", "Subir a mensagem " + num, i === 0),
      buildToolButton("down", "down", "Descer a mensagem " + num, i === n - 1),
      buildToolButton("remove", "trash", "Remover a mensagem " + num, false),
    );
    head.append(h, tools);
    li.append(head);
    if (it.id) {
      // v2.8 (P1): quem gravou esta mensagem por último (só modo contas); mensagem nova ainda não tem autor
      const autor = mk("p", "autor msg-card__autor");
      // fab-1..fab-7 sem autor (mesmo depois do 1º salvamento em modo contas) seguem "de fábrica", não "Antes das contas"
      const deFab = msgs.deFabrica || (!it.autorNome && /^fab-/.test(it.id));
      pintarAutor(autor, it.autorNome, deFab ? "Mensagem de fábrica" : "");
      if (!autor.hidden) li.append(autor);
    }
    li.append(buildMsgField(it, "titulo"), buildMsgField(it, "texto"));
    it.isNew = false;
    return li;
  }

  /** Foca um controle de um cartão; se estiver desabilitado, tenta o vizinho lógico. */
  function focusMsgControl(key, what) {
    const li = msgsList.querySelector('.msg-card[data-key="' + key + '"]');
    if (!li) return;
    const pick = (sel) => li.querySelector(sel);
    let el = null;
    if (what === "titulo" || what === "texto") el = pick('[data-field="' + what + '"]');
    else el = pick('[data-act="' + what + '"]');
    if (el && el.disabled) el = pick('[data-act="' + (what === "up" ? "down" : "up") + '"]');
    if (el && !el.disabled) el.focus();
  }

  /** Reconstrói a lista a partir do rascunho (mudanças estruturais: mover, remover, adicionar). */
  function renderDraft(focus) {
    const n = draft.length;
    msgsList.replaceChildren(...draft.map((it, i) => buildMsgCard(it, i, n)));
    msgsLoading.hidden = true;
    msgsEmpty.hidden = n > 0;
    setText(msgsCount, n === 1 ? "1 mensagem de " + MSG_MAX : n + " mensagens de " + MSG_MAX);
    const full = n >= MSG_MAX;
    btnMsgsAdd.disabled = full;
    msgsLimit.hidden = !full;
    btnMsgsFactory.hidden = msgs.deFabrica;
    if (focus) focusMsgControl(focus.key, focus.what);
  }

  function startDraft(m) {
    draft = m.items.map((x) => ({ key: ++draftKey, id: x.id, titulo: x.titulo, texto: x.texto, autorNome: x.autorNome, errTitulo: "", errTexto: "", isNew: false }));
    draftVersao = m.versao;
    draftBase = draftSig();
    draftRemoved = null;
    msgsUndo.hidden = true;
    showMsgsError("", false);
    hideMsgsConfirm();
    renderDraft(null);
    setMsgsReady(true);
  }

  async function openMessagesEditor() {
    if (msgsDialog.open || authLocked || shuttingDown || !pode("mensagens_editar")) return;
    const session = ++msgsSession;
    msgsLeaveClean = false;
    draft = [];
    draftRemoved = null;
    msgsUndo.hidden = true;
    showMsgsError("", false);
    hideMsgsConfirm();
    msgsList.replaceChildren();
    msgsEmpty.hidden = true;
    msgsLimit.hidden = true;
    msgsLoading.hidden = false;
    setText(msgsCount, "");
    btnMsgsFactory.hidden = true;
    setMsgsReady(false);
    msgsDialog.showModal();
    btnMsgsCancel.focus();
    try {
      const m = await fetchMessages();
      if (session !== msgsSession || !msgsDialog.open) return;
      applyMessages(m);
      startDraft(m);
      msgsAnnounce("Mensagens carregadas.");
      offerPendingDraft(m);
    } catch (err) {
      if (session !== msgsSession || !msgsDialog.open) return;
      msgsLoading.hidden = true;
      showMsgsError("Não foi possível carregar as mensagens agora. Feche e tente de novo.", false);
    }
  }

  /**
   * Clique no fundo (::backdrop) de um <dialog>. Exige que o botão do mouse TAMBÉM tenha sido
   * apertado no fundo: arrastar para selecionar texto e soltar fora não conta como clique no fundo.
   */
  function onBackdropClick(dlg, fn) {
    let downOnBackdrop = false;
    dlg.addEventListener("pointerdown", (e) => { downOnBackdrop = e.target === dlg; });
    dlg.addEventListener("click", (e) => {
      const ok = e.target === dlg && downOnBackdrop;
      downOnBackdrop = false;
      if (ok) fn();
    });
  }

  /** Fecha um <dialog> com a animação de saída (como as Configurações). */
  function closeDialogAnimated(dlg) {
    if (!dlg.open) return;
    if (prefersReducedMotion()) { dlg.close(); return; }
    dlg.classList.add("is-closing");
    setTimeout(() => {
      dlg.classList.remove("is-closing");
      if (dlg.open) dlg.close();
    }, 200);
  }

  /** Cancelar / Esc / clique no fundo: pergunta antes de jogar fora o que foi digitado. */
  function requestCloseEditor() {
    if (!msgsDialog.open || msgsBusy) return;
    if (!msgsDirty()) { closeDialogAnimated(msgsDialog); return; }
    showMsgsConfirm({
      title: "Descartar as alterações?",
      text: "O que você mudou ainda não foi salvo.",
      yes: "Descartar",
      no: "Continuar editando",
      onYes: () => { msgsLeaveClean = true; closeDialogAnimated(msgsDialog); },
    });
  }

  /** Põe no editor os cartões de `items` sobre a versão atual `m` do servidor (id que sumiu vira mensagem nova). */
  function adoptDraft(items, m) {
    const existing = new Map(m.items.map((x) => [x.id, x.autorNome])); // id -> autor da versão atual
    draft = items.map((x) => ({
      key: ++draftKey, id: x.id && existing.has(x.id) ? x.id : null, titulo: x.titulo, texto: x.texto,
      autorNome: x.id && existing.has(x.id) ? existing.get(x.id) : "", errTitulo: "", errTexto: "", isNew: false,
    }));
    draftVersao = m.versao; // draftBase continua sendo a lista do servidor: o editor segue "sujo"
    draftRemoved = null;
    msgsUndo.hidden = true;
    showMsgsError("", false);
    renderDraft(null);
  }

  /** Se o editor anterior fechou sujo sem perguntar, oferece continuar de onde parou. */
  function offerPendingDraft(m) {
    if (!pendingDraft) return;
    const p = pendingDraft;
    showMsgsConfirm({
      title: "Continuar a edição de antes?",
      text: p.versao === m.versao
        ? "A janela fechou antes de você salvar. Dá para voltar ao que você estava escrevendo."
        : "A janela fechou antes de você salvar, e outro aparelho mudou as mensagens nesse meio tempo. Se continuar e salvar, a sua versão fica por cima.",
      yes: "Continuar de onde parei",
      no: "Começar de novo",
      focusYes: true,
      onYes: () => {
        pendingDraft = null;
        adoptDraft(p.items, m);
        msgsAnnounce("Edição anterior recuperada.");
      },
      onNo: () => { pendingDraft = null; },
    });
  }

  // ---- Edição nos cartões (delegação de eventos) ----
  const draftByKey = (key) => draft.find((d) => String(d.key) === String(key));

  msgsList.addEventListener("input", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLElement) || !el.dataset.field) return;
    const it = draftByKey(el.dataset.key);
    if (!it) return;
    const field = el.dataset.field;
    it[field] = el.value;
    const li = el.closest(".msg-card");
    const counter = li.querySelector('[data-counter="' + field + '"]');
    paintCounter(counter, el.value.length, field === "texto" ? MSG_TEXT_MAX : MSG_TITLE_MAX);
    // escrever corrige o aviso daquele campo
    const errKey = field === "texto" ? "errTexto" : "errTitulo";
    if (it[errKey]) {
      it[errKey] = "";
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
      const err = el.id ? document.getElementById(el.id + "-erro") : null;
      if (err) { err.hidden = true; err.textContent = ""; }
      if (!draft.some((d) => d.errTitulo || d.errTexto)) showMsgsError("", false);
    }
    hideMsgsConfirm();
  });

  function moveDraft(key, delta) {
    const i = draft.findIndex((d) => String(d.key) === String(key));
    const j = i + delta;
    if (i < 0 || j < 0 || j >= draft.length) return;
    const it = draft[i];
    draft[i] = draft[j];
    draft[j] = it;
    renderDraft({ key: it.key, what: delta < 0 ? "up" : "down" });
    msgsAnnounce("Mensagem " + (i + 1) + " movida para a posição " + (j + 1) + " de " + draft.length + ".");
  }

  function removeDraft(key) {
    const i = draft.findIndex((d) => String(d.key) === String(key));
    if (i < 0) return;
    const [gone] = draft.splice(i, 1);
    draftRemoved = { item: gone, index: i };
    const name = gone.titulo.trim() || "sem nome";
    setText(msgsUndoText, "Mensagem " + (i + 1) + " (" + name + ") removida.");
    msgsUndo.hidden = false;
    const next = draft[Math.min(i, draft.length - 1)];
    renderDraft(next ? { key: next.key, what: "titulo" } : null);
    if (!next) btnMsgsAdd.focus();
  }

  msgsList.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button[data-act]") : null;
    if (!btn || btn.disabled || !msgsList.contains(btn) || msgsBusy) return;
    const key = btn.closest(".msg-card").dataset.key;
    hideMsgsConfirm();
    if (btn.dataset.act === "up") moveDraft(key, -1);
    else if (btn.dataset.act === "down") moveDraft(key, 1);
    else if (btn.dataset.act === "remove") removeDraft(key);
  });

  btnMsgsUndo.addEventListener("click", () => {
    if (!draftRemoved || draft.length >= MSG_MAX) return;
    const { item, index } = draftRemoved;
    draftRemoved = null;
    msgsUndo.hidden = true;
    const at = Math.min(index, draft.length);
    draft.splice(at, 0, item);
    renderDraft({ key: item.key, what: "titulo" });
    msgsAnnounce("Mensagem restaurada na posição " + (at + 1) + ".");
  });

  btnMsgsAdd.addEventListener("click", () => {
    if (!msgsReady || msgsBusy) return;
    hideMsgsConfirm();
    if (draft.length >= MSG_MAX) { msgsLimit.hidden = false; return; }
    const it = { key: ++draftKey, id: null, titulo: "", texto: "", errTitulo: "", errTexto: "", isNew: true };
    draft.push(it);
    renderDraft({ key: it.key, what: "titulo" });
    msgsAnnounce("Mensagem " + draft.length + " adicionada.");
  });

  // ---- Restaurar de fábrica (grava na hora, depois de confirmar) ----
  btnMsgsFactory.addEventListener("click", () => {
    if (!msgsReady || msgsBusy) return;
    showMsgsConfirm({
      title: "Restaurar as mensagens de fábrica?",
      text: "As suas mensagens serão apagadas e voltam as originais do Proclamare. Vale na hora, sem precisar salvar.",
      yes: "Sim, restaurar",
      no: "Manter as minhas",
      onYes: restoreFactoryMessages,
    });
  });

  /** Texto do erro conforme o status HTTP (e o 409 de versão antiga). */
  function msgsHttpError(r) {
    if (r.status === 409 && r.data.codigo === "versao_mudou") {
      return {
        text: "Outro aparelho mudou as mensagens. Recarregue para ver a versão atual. Recarregar descarta o que você digitou; “Manter o que digitei” guarda o seu texto e, ao salvar, ele fica por cima.",
        reload: true,
      };
    }
    if (r.status === 429) return { text: "Muitas alterações seguidas. Espere um minuto e tente de novo.", reload: false };
    if (r.status === 413) return { text: "As mensagens ficaram grandes demais. Encurte alguns textos.", reload: false };
    const t = typeof r.data.error === "string" && r.data.error ? r.data.error : "Não foi possível salvar. Tente de novo.";
    return { text: t, reload: false };
  }

  function setMsgsBusy(on) {
    msgsBusy = on;
    btnMsgsSave.classList.toggle("is-loading", on);
    for (const b of [btnMsgsSave, btnMsgsAdd, btnMsgsFactory, btnMsgsCancel]) {
      if (on) b.setAttribute("aria-disabled", "true");
      else if (msgsReady || b === btnMsgsCancel) b.removeAttribute("aria-disabled");
    }
  }

  async function restoreFactoryMessages() {
    hideMsgsConfirm();
    if (msgsBusy) return;
    setMsgsBusy(true);
    try {
      const r = await postJSON("/api/mensagens/restaurar", { versao: draftVersao }, { timeout: 10000 });
      const parsed = r.ok ? parseMessages(r.data) : null;
      if (parsed) {
        applyMessages(parsed);
        msgsLeaveClean = true;
        closeDialogAnimated(msgsDialog);
        toast("Mensagens de fábrica restauradas.", "success");
      } else {
        const er = msgsHttpError(r);
        showMsgsError(er.text, er.reload);
        if (er.reload) btnMsgsReload.focus();
      }
    } catch (err) {
      if (err.name !== "AuthLockedError") showMsgsError("Sem conexão com o servidor. Tente de novo.", false);
    } finally {
      setMsgsBusy(false);
    }
  }

  btnMsgsReload.addEventListener("click", async () => {
    if (msgsBusy) return;
    setMsgsBusy(true);
    try {
      const m = await fetchMessages();
      applyMessages(m);
      startDraft(m);
      msgsAnnounce("Mensagens recarregadas com a versão atual.");
      btnMsgsAdd.focus();
    } catch (err) {
      if (err.name !== "AuthLockedError") showMsgsError("Não foi possível recarregar agora. Tente de novo.", true);
    } finally {
      setMsgsBusy(false);
    }
  });

  // 409: busca a versão atual mas MANTÉM o que foi digitado; salvar depois grava por cima (decisão do dono do texto).
  btnMsgsKeep.addEventListener("click", async () => {
    if (msgsBusy) return;
    setMsgsBusy(true);
    try {
      const m = await fetchMessages();
      applyMessages(m);
      adoptDraft(draft, m);
      msgsAnnounce("Seu texto foi mantido. Ao salvar, ele fica por cima do que o outro aparelho gravou.");
      btnMsgsSave.focus();
    } catch (err) {
      if (err.name !== "AuthLockedError") showMsgsError("Não foi possível recarregar agora. Tente de novo.", true);
    } finally {
      setMsgsBusy(false);
    }
  });

  // ---- Salvar ----
  async function saveMessages() {
    if (!msgsReady || msgsBusy) return;
    hideMsgsConfirm();
    // limpa e confere cada campo; os avisos aparecem embaixo do campo com problema
    let firstBad = null;
    for (const it of draft) {
      it.titulo = cleanMsgText(it.titulo, false);
      it.texto = cleanMsgText(it.texto, true);
      it.errTitulo = it.titulo ? (it.titulo.length > MSG_TITLE_MAX ? "O nome pode ter até " + MSG_TITLE_MAX + " letras." : "") : "Dê um nome ao botão.";
      it.errTexto = it.texto ? (it.texto.length > MSG_TEXT_MAX ? "O texto pode ter até " + MSG_TEXT_MAX + " letras." : "") : "Escreva o texto que será anunciado.";
      if (!firstBad && it.errTitulo) firstBad = { key: it.key, what: "titulo" };
      if (!firstBad && it.errTexto) firstBad = { key: it.key, what: "texto" };
    }
    if (firstBad) {
      renderDraft(firstBad);
      showMsgsError("Corrija os campos destacados antes de salvar.", false);
      return;
    }
    showMsgsError("", false);
    setMsgsBusy(true);
    try {
      const body = { versao: draftVersao, mensagens: draft.map((d) => (d.id ? { id: d.id, titulo: d.titulo, texto: d.texto } : { titulo: d.titulo, texto: d.texto })) };
      const r = await postJSON("/api/mensagens", body, { timeout: 12000 });
      const parsed = r.ok ? parseMessages(r.data) : null;
      if (parsed) {
        applyMessages(parsed);
        msgsLeaveClean = true;
        closeDialogAnimated(msgsDialog);
        toast(parsed.items.length === 1 ? "Mensagem salva." : "Mensagens salvas.", "success");
        return;
      }
      // erro de um campo específico: mostra embaixo dele
      const idx = r.data.indice;
      const target = r.status === 400 && Number.isInteger(idx) ? draft[idx] : null;
      if (target && (r.data.campo === "titulo" || r.data.campo === "texto") && typeof r.data.error === "string") {
        if (r.data.campo === "titulo") target.errTitulo = r.data.error;
        else target.errTexto = r.data.error;
        renderDraft({ key: target.key, what: r.data.campo });
        showMsgsError("Corrija os campos destacados antes de salvar.", false);
        return;
      }
      const er = msgsHttpError(r);
      showMsgsError(er.text, er.reload);
      if (er.reload) btnMsgsReload.focus();
    } catch (err) {
      if (err.name !== "AuthLockedError") showMsgsError("Sem conexão com o servidor. Tente de novo.", false);
    } finally {
      setMsgsBusy(false);
    }
  }

  btnMsgsSave.addEventListener("click", saveMessages);
  btnMsgsCancel.addEventListener("click", requestCloseEditor);
  btnMsgsConfirmNo.addEventListener("click", () => {
    const fn = confirmNo;
    hideMsgsConfirm();
    if (fn) fn();
  });
  btnMsgsConfirmYes.addEventListener("click", () => {
    const fn = confirmYes;
    hideMsgsConfirm();
    if (fn) fn();
  });
  btnMsgsEdit.addEventListener("click", openMessagesEditor);
  msgsDialog.addEventListener("cancel", (e) => { e.preventDefault(); requestCloseEditor(); });
  onBackdropClick(msgsDialog, requestCloseEditor);
  msgsDialog.addEventListener("close", () => {
    // Fechou sujo sem passar pela pergunta (ex.: Esc duas vezes no Chrome/Edge): guarda o rascunho.
    if (msgsDirty() && !msgsLeaveClean && !authLocked && !shuttingDown) {
      pendingDraft = { items: draft.map((d) => ({ id: d.id, titulo: d.titulo, texto: d.texto })), versao: draftVersao };
    } else if (msgsLeaveClean || authLocked || shuttingDown) {
      pendingDraft = null; // saiu de propósito ou a sessão acabou: nada de texto guardado na memória
    }
    msgsSession++;
    msgsReady = false;
    draft = [];
    draftRemoved = null;
    msgsList.replaceChildren(); // não deixa texto digitado parado no DOM
    hideMsgsConfirm();
    setMsgsBusy(false);
    if (!shuttingDown && !authLocked) btnMsgsEdit.focus();
  });

  // ======================================================================
  // 11c. Teste das caixas em loop (v2.8.10)
  // ======================================================================
  // GET /api/teste-caixas (qualquer sessão) -> {tocando, titulo, repeticao, restante_s, teto_s, fim_motivo}.
  // POST /iniciar {mensagem_id} e /parar {} só com a capacidade "teste_caixas" (ADM; modo PIN: só o PC das caixas).
  // Quem não tem a capacidade NUNCA chama os POST: vê só a caixa de status enquanto toca (o tile some quando parado).
  // Título e demais textos entram só por textContent.
  const testeTile = $("tile-teste");
  const testeCtl = $("teste-ctl");
  const testeSelect = $("teste-select");
  const btnTesteIniciar = $("btn-teste-iniciar");
  const btnTesteParar = $("btn-teste-parar");
  const testeMsg = $("teste-msg");
  const testeBox = $("teste-status");
  const testeBoxTitulo = $("teste-status-titulo");
  const testeBoxDet = $("teste-status-det");
  const testeUso = $("teste-uso");
  const TESTE_POLL_PARADO_MS = 4000; // parado: ~4 s (o agendador roda a cada 2 s e pula o que sobra)
  const TESTE_TITULO_MAX = 80;
  const TESTE_FIM = {
    parado: "Loop parado.",
    tempo: "Loop desligado: 1 h 30 min completos.",
    erro: "O loop parou por um erro.",
    desligando: "O Proclamare foi desligado.",
    limite_diario: "Loop desligado: limite de 3 h de teste por dia.",
  };
  const PRONTO_PARA_ANUNCIAR = "Pronto para anunciar."; // = o texto inicial de #announce-status no index.html
  const TESTE_BLOQUEIO_MSG = "Teste das caixas tocando. Anúncios bloqueados até o administrador parar.";
  const podeTesteCaixas = () => (auth.modoContas ? auth.permissoes.includes("teste_caixas") : auth.supported && auth.local);

  // `tocando` começa null: o 1º GET só define o ponto de partida (um fim antigo nunca é mostrado ao recarregar).
  const teste = { tocando: null, titulo: "", repeticao: 0, restanteS: null, recebidoEm: 0, ultimoGet: 0, seq: 0, usadoS: null, limiteS: null, ocupado: false, parando: false, msgTimer: 0, tick: 0 };

  /** "1 h 21 min", "45 min", "30 s": minutos arredondados para cima, para o teto de 5400 s aparecer como 1 h 30 min. */
  function testeDuracao(s) {
    if (s < 60) return Math.max(0, s) + " s";
    const min = Math.ceil(s / 60);
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h ? (m ? h + " h " + m + " min" : h + " h") : min + " min";
  }

  /** Tempo já usado, em minutos para baixo ("0 min", "45 min", "1 h 05 min"). */
  function testeMinutos(s) {
    const min = Math.floor(Math.max(0, s) / 60);
    const h = Math.floor(min / 60);
    return h ? h + " h " + String(min % 60).padStart(2, "0") + " min" : min + " min";
  }
  const testeDiaEsgotado = () => teste.usadoS !== null && teste.limiteS !== null && teste.usadoS >= teste.limiteS;

  /** Mensagem da linha de resultado do tile (some sozinha); `tom`: "" | "warn" | "error". */
  function testeAviso(texto, tom) {
    clearTimeout(teste.msgTimer);
    testeMsg.classList.toggle("is-warn", tom === "warn");
    testeMsg.classList.toggle("is-error", tom === "error");
    setText(testeMsg, texto || "");
    testeMsg.hidden = !texto;
    if (texto) teste.msgTimer = setTimeout(() => testeAviso("", ""), 8000);
  }

  /** Reconstrói o <select> com as Mensagens prontas atuais (chamado quando a lista muda); mantém a escolha se ainda existe. */
  function testeMontarSelect() {
    const antes = testeSelect.value;
    const itens = msgs.loaded ? msgs.items : [];
    if (!itens.length) {
      const o = document.createElement("option");
      o.value = "";
      o.textContent = msgs.loaded ? "Nenhuma mensagem pronta" : "Carregando mensagens…";
      testeSelect.replaceChildren(o);
    } else {
      testeSelect.replaceChildren(...itens.map((m) => {
        const o = document.createElement("option");
        o.value = m.id;
        o.textContent = m.titulo;
        return o;
      }));
      if (itens.some((m) => m.id === antes)) testeSelect.value = antes;
    }
    testeRender();
  }

  /** Pinta o tile conforme perfil e estado (só troca o que mudou: setText e toggles não mexem no DOM à toa). */
  function testeRender() {
    const pode = podeTesteCaixas();
    const tocando = teste.tocando === true;
    testeTile.hidden = !(pode || tocando);
    testeCtl.classList.toggle("perm-off", !pode);
    testeBox.hidden = !tocando;
    btnTesteIniciar.hidden = tocando;
    btnTesteParar.hidden = !tocando;
    const temItens = msgs.loaded && msgs.items.length > 0;
    testeSelect.disabled = !pode || tocando || teste.ocupado || !temItens;
    btnTesteIniciar.disabled = !pode || teste.ocupado || !temItens || testeDiaEsgotado();
    if (teste.usadoS !== null && teste.limiteS !== null) {
      setText(testeUso, testeDiaEsgotado()
        ? "Limite de " + testeMinutos(teste.limiteS) + " de teste por dia atingido. Tente amanhã."
        : "Hoje: " + testeMinutos(teste.usadoS) + " usados de " + testeMinutos(teste.limiteS));
    }
    btnTesteIniciar.classList.toggle("is-loading", teste.ocupado);
    btnTesteIniciar.setAttribute("aria-busy", String(teste.ocupado));
    btnTesteParar.disabled = !pode || teste.parando;
    btnTesteParar.classList.toggle("is-loading", teste.parando);
    if (tocando) {
      const t = teste.titulo ? " “" + teste.titulo + "”" : "";
      setText(testeBoxTitulo, pode ? "Tocando em loop:" + t : "Teste das caixas tocando:" + t);
      testeAtualizarDet();
    }
    // contagem regressiva no cliente entre um poll e outro (1 s; só com o loop tocando e a aba à vista)
    if (tocando && !teste.tick) teste.tick = setInterval(() => { if (!document.hidden) testeAtualizarDet(); }, 1000);
    else if (!tocando && teste.tick) { clearInterval(teste.tick); teste.tick = 0; }
  }

  function testeAtualizarDet() {
    let txt = "Repetição " + teste.repeticao;
    if (teste.restanteS !== null) {
      const resta = Math.max(0, teste.restanteS - Math.floor((performance.now() - teste.recebidoEm) / 1000));
      txt += " · desliga sozinho em " + testeDuracao(resta);
    }
    setText(testeBoxDet, txt);
  }

  /** Lê o corpo do GET/POST; devolve null se vier fora do formato. */
  function testeLer(d) {
    if (!d || typeof d !== "object" || typeof d.tocando !== "boolean") return null;
    const inteiro = (v, max) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : null);
    return {
      tocando: d.tocando,
      titulo: typeof d.titulo === "string" ? truncate(d.titulo.replace(/\s+/g, " ").trim(), TESTE_TITULO_MAX) : "",
      repeticao: inteiro(d.repeticao, 1e6) || 0,
      restanteS: inteiro(d.restante_s, 86400),
      usadoS: inteiro(d.usado_hoje_s, 86400),
      limiteS: inteiro(d.limite_dia_s, 86400),
      fim: Object.prototype.hasOwnProperty.call(TESTE_FIM, d.fim_motivo) ? d.fim_motivo : null,
    };
  }

  /** Aplica um estado novo: avisa início/fim vistos NESTA sessão do painel e repinta. */
  function testeAplicar(d) {
    const n = testeLer(d);
    if (!n) return;
    const antes = teste.tocando;
    teste.tocando = n.tocando;
    teste.titulo = n.titulo;
    teste.repeticao = n.repeticao;
    teste.restanteS = n.restanteS;
    teste.usadoS = n.usadoS;
    teste.limiteS = n.limiteS;
    teste.recebidoEm = performance.now();
    if (n.tocando && antes !== true) {
      // começou (por mim, por outro aparelho ou já tocava ao abrir o painel): o servidor bloqueia os anúncios
      if (!announcing) setStatus(TESTE_BLOQUEIO_MSG, "warn");
    } else if (antes === true && !n.tocando) {
      const fim = n.fim ? TESTE_FIM[n.fim] : TESTE_FIM.parado;
      toast(fim, n.fim === "erro" ? "warn" : "info");
      if (podeTesteCaixas()) testeAviso(fim, n.fim === "erro" ? "warn" : "");
      if (!announcing && announceStatus.textContent === TESTE_BLOQUEIO_MSG) setStatus(PRONTO_PARA_ANUNCIAR, "");
    }
    testeRender();
  }

  /** Tarefa do agendador: parado ~4 s, tocando 2 s; a aba oculta pausa (agendador). Erro de rede = silêncio. */
  async function testePoll() {
    if (authLocked) return;
    if (teste.tocando === false && Date.now() - teste.ultimoGet < TESTE_POLL_PARADO_MS - 100) return;
    teste.ultimoGet = Date.now();
    const s = ++teste.seq; // um GET velho nunca sobrescreve o estado de um POST que veio depois
    try {
      const r = await getJSON("/api/teste-caixas", { timeout: 6000 });
      if (s !== teste.seq) return;
      if (r.ok) testeAplicar(r.data);
    } catch (e) { /* tenta de novo no próximo ciclo */ }
  }

  /** Texto de erro dos POST: o do servidor quando existe (cortado), senão um padrão por status. */
  function testeErroTexto(r, padrao) {
    if (typeof r.data.error === "string" && r.data.error) return truncate(r.data.error, 200);
    if (r.status === 429) return "Muitos pedidos seguidos. Espere um pouco e tente de novo.";
    if (r.status === 403) return "Só o administrador pode controlar o teste das caixas.";
    return padrao;
  }

  async function testeIniciar() {
    if (teste.ocupado || teste.tocando === true || !podeTesteCaixas()) return;
    const id = testeSelect.value;
    if (!id) { testeAviso("Escolha uma mensagem pronta.", "warn"); return; }
    teste.ocupado = true;
    testeAviso("", "");
    testeRender();
    try {
      ++teste.seq; // invalida GET em voo (antes e depois do POST)
      const r = await postJSON("/api/teste-caixas/iniciar", { mensagem_id: id }, { timeout: 15000 });
      ++teste.seq;
      if (r.ok) {
        testeAplicar(r.data);
      } else if (r.status === 404 && r.data.codigo === "mensagem_inexistente") {
        testeAviso("Essa mensagem não existe mais. A lista foi atualizada: escolha de novo.", "warn");
        refreshMessages();
      } else if (r.status === 409) {
        testeAviso(testeErroTexto(r, "Já há um som tocando. Tente de novo em instantes."), "warn");
        if (r.data.codigo === "teste_tocando") scheduler.kick("teste-caixas");
      } else {
        testeAviso(testeErroTexto(r, "Não foi possível iniciar o loop."), "error");
      }
    } catch (e) {
      testeAviso(e && e.name === "TimeoutError" ? "O servidor demorou demais para responder." : "Erro de conexão com o servidor.", "error");
    } finally {
      teste.ocupado = false;
      testeRender();
    }
  }

  async function testeParar() {
    if (teste.parando || !podeTesteCaixas()) return;
    teste.parando = true;
    testeRender();
    try {
      ++teste.seq;
      const r = await postJSON("/api/teste-caixas/parar", {}, { timeout: 15000 });
      ++teste.seq;
      if (r.ok) {
        testeAplicar(r.data);
        // fala do Windows não cortável: o servidor ainda não parou; avisa em vez de reabilitar em silêncio
        if (teste.tocando === true) testeAviso("Parando ao fim da fala atual…", "warn");
      }
      else testeAviso(testeErroTexto(r, "Não foi possível parar o loop. Tente de novo."), "error");
    } catch (e) {
      testeAviso("Erro de conexão com o servidor. Tente parar de novo.", "error");
    } finally {
      teste.parando = false;
      testeRender();
    }
  }

  btnTesteIniciar.addEventListener("click", testeIniciar);
  btnTesteParar.addEventListener("click", testeParar);

  // ======================================================================
  // 12. Anunciar / Testar (o abaixamento da música acontece no servidor)
  // ======================================================================
  let announcing = false;

  function setStatus(message, tone) {
    setText(announceStatus, message);
    announceStatus.classList.toggle("is-live", tone === "live");
    announceStatus.classList.toggle("is-error", tone === "error");
    announceStatus.classList.toggle("is-warn", tone === "warn");
  }

  function engineLabel(code) {
    return { online: "online", offline: "offline", offline_fallback: "offline, sem internet" }[code] || String(code || "");
  }

  function setAnnouncing(on, isTest) {
    announcing = on;
    rootEl.dataset.announcing = String(on);
    if (on) { // garante que a pílula "No ar" (primeira) apareça na faixa de status do celular
      const row = document.querySelector(".status-row");
      if (row) row.scrollTo({ left: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    viz.classList.toggle("is-live", on);
    for (const b of [btnAnnounce, btnTest]) {
      b.setAttribute("aria-disabled", String(on)); // aria-disabled mantém o foco no botão
    }
    btnAnnounce.classList.toggle("is-loading", on && !isTest);
    btnTest.classList.toggle("is-loading", on && !!isTest);
    btnAnnounce.setAttribute("aria-busy", String(on));
    setText(btnAnnounceLabel, on && !isTest ? "Anunciando…" : "Anunciar");
  }

  async function doAnnounce(isTest) {
    if (announcing) return;
    // v2.7.1: o servidor recusa controle/invisíveis (inclui TAB). TAB vira espaço; o resto é removido antes de enviar.
    const text = isTest ? TEST_TEXT : cleanMsgText(messageText.value, true);
    if (!text) {
      setStatus("Digite ou escolha uma mensagem antes de anunciar.", "warn");
      toast("Digite ou escolha uma mensagem antes de anunciar.", "warn", { silent: true });
      messageText.focus();
      return;
    }
    if (text.length > MAX_CHARS) {
      setStatus("A mensagem passa de " + MAX_CHARS + " caracteres.", "error");
      toast("A mensagem passa de " + MAX_CHARS + " caracteres.", "error", { silent: true });
      return;
    }

    setAnnouncing(true, isTest);
    setStatus(isTest ? "Testando as caixas de som…" : "Tocando o anúncio…", "live");

    // v2.8: motor, voz, velocidade e aviso vêm da voz da loja, guardada no servidor
    const payload = isTest ? { text, teste: true } : { text };

    try {
      // O servidor responde quando o áudio termina: timeout generoso.
      const { ok, status, data } = await postJSON("/api/announce", payload, { timeout: 240000 });
      if (ok && data.ok) {
        const msg = (isTest ? "Teste concluído (" : "Anúncio tocado (") + engineLabel(data.engine_used) + ").";
        setStatus(msg, "");
        toast(msg, "success", { silent: true });
        if (typeof data.warning === "string" && data.warning) toast(data.warning, "warn");
        // v2.4.2: a música do Spotify não abaixou / não voltou ao volume de antes
        const avisoMusica = spotifyAvisoMusica(data);
        if (avisoMusica) {
          setStatus(msg + " " + avisoMusica, "warn");
          toast(avisoMusica, "warn", { duration: 10000 });
        }
        // v2.3: saída de anúncio em fallback (a configurada estava indisponível): o operador precisa saber onde saiu
        if (typeof data.aviso === "string" && data.aviso) toast(data.aviso, "warn", { duration: 9000 });
        if (!isTest) addHistory(text);
      } else if (status === 403 && data.codigo === "sem_permissao") {
        // v2.8.10: voz da loja travada para gerentes/remotos: a mensagem é a do servidor; o request() já relê as permissões
        const msg = typeof data.error === "string" && data.error ? str(data.error, 200) : "Seu perfil não pode usar esta função.";
        setStatus(msg, "warn");
        toast(msg, "warn", { silent: true });
      } else if (status === 429) {
        // v2.7.1: aparelhos da rede podem anunciar até 10 vezes por minuto
        const msg = "Muitos anúncios seguidos. Espere um minuto e tente de novo.";
        setStatus(msg, "warn");
        toast(msg, "warn", { silent: true });
      } else if (status === 409) {
        // v2.6: durante um áudio agendado a mensagem do servidor diz qual ("Programação tocando: <nome>")
        const msg = typeof data.error === "string" && data.error ? data.error : "Já existe um anúncio tocando. Aguarde terminar e tente de novo.";
        setStatus(msg, "warn");
        toast(msg, "info", { silent: true });
      } else {
        const msg = typeof data.error === "string" && data.error ? data.error : "Não foi possível tocar o anúncio.";
        setStatus("Erro: " + msg, "error");
        toast(msg, "error", { silent: true });
      }
    } catch (e) {
      const msg = e && e.name === "TimeoutError"
        ? "O servidor demorou demais para responder."
        : "Erro de conexão com o servidor.";
      setStatus(msg, "error");
      toast(msg, "error", { silent: true });
    } finally {
      setAnnouncing(false, isTest);
    }
  }

  btnAnnounce.addEventListener("click", () => doAnnounce(false));
  btnTest.addEventListener("click", () => doAnnounce(true));

  // ---- Visualizador (barras animadas via transform) ----
  (function buildViz() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 32; i++) {
      const bar = document.createElement("span");
      bar.className = "viz__bar";
      const base = 0.14 + 0.2 * Math.abs(Math.sin(i * 0.55));
      const peak = 0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + 1));
      bar.style.setProperty("--h", base.toFixed(2));
      bar.style.setProperty("--peak", peak.toFixed(2));
      bar.style.setProperty("--d", (((i * 137) % 700) / 1000).toFixed(2) + "s");
      bar.style.setProperty("--t", (0.5 + ((i * 53) % 50) / 100).toFixed(2) + "s");
      frag.appendChild(bar);
    }
    viz.appendChild(frag);
  })();

  // ======================================================================
  // 13. Histórico (localStorage, últimos 20)
  // ======================================================================
  function loadHistory() {
    const raw = store.get(LS.history);
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((x) => x && typeof x.text === "string" && isNum(x.t) && Math.abs(x.t) < 8.64e15)
        .slice(0, HISTORY_MAX)
        .map((x) => ({ t: x.t, text: x.text.slice(0, MAX_CHARS) }));
    } catch (e) {
      return [];
    }
  }

  let history = loadHistory();

  function pad2(n) { return String(n).padStart(2, "0"); }

  function renderHistory(newestIsNew) {
    const frag = document.createDocumentFragment();
    if (!history.length) {
      const li = document.createElement("li");
      li.className = "history__empty";
      li.textContent = "Nenhum anúncio ainda. Os últimos 20 aparecem aqui.";
      frag.appendChild(li);
    }
    history.forEach((entry, index) => {
      try {
        frag.appendChild(buildHistoryItem(entry, index, newestIsNew));
      } catch (e) { /* item corrompido: ignora sem derrubar a tela */ }
    });
    historyList.replaceChildren(frag);
    btnHistoryClear.hidden = !history.length;
  }

  /** Monta um <li> do histórico (pode lançar se a data for inválida). */
  function buildHistoryItem(entry, index, newestIsNew) {
    const d = new Date(entry.t);
    const hhmm = pad2(d.getHours()) + ":" + pad2(d.getMinutes());
    const li = document.createElement("li");
    li.className = "history__item" + (newestIsNew && index === 0 ? " is-new" : "");

    const time = document.createElement("time");
    time.className = "history__time";
    time.dateTime = d.toISOString();
    time.textContent = hhmm;

    const p = document.createElement("p");
    p.className = "history__text";
    p.textContent = entry.text;
    p.title = entry.text;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn--ghost btn--icon btn--sm";
    btn.dataset.index = String(index);
    btn.setAttribute("aria-label", "Reutilizar a mensagem das " + hhmm);
    btn.title = "Reutilizar mensagem";
    btn.appendChild(makeIcon("reuse"));

    li.append(time, p, btn);
    return li;
  }

  function addHistory(text) {
    history.unshift({ t: Date.now(), text: text.slice(0, MAX_CHARS) });
    history = history.slice(0, HISTORY_MAX);
    store.set(LS.history, JSON.stringify(history));
    renderHistory(true);
  }

  historyList.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-index]");
    if (!btn || !historyList.contains(btn)) return;
    const entry = history[Number(btn.dataset.index)];
    if (!entry) return;
    useMessage(entry.text, true);
    toast("Mensagem recolocada no campo. Revise e anuncie.", "info", { duration: 2800 });
  });

  btnHistoryClear.addEventListener("click", () => {
    history = [];
    store.remove(LS.history);
    renderHistory(false);
    toast("Histórico limpo.", "info", { duration: 2500 });
  });

  // ======================================================================
  // 14. Fonte de música (Spotify | YouTube | Minhas músicas)
  // ======================================================================
  const sourceGroup = initGroup(sourceSwitch, { role: "radio", onSelect: onSourceChange });
  /** YouTube e Minhas músicas dividem o mesmo painel (tocador, "tocando agora" e fila). */
  const isTocadorSource = (src) => src === "youtube" || src === "musicas";

  /**
   * Mostra o pane da fonte ativa. No modo "tocador" o pane do YouTube NUNCA
   * recebe `hidden` (display:none pode pausar o iframe): fica fora da tela.
   * O mesmo pane serve ao YouTube e às Minhas músicas; o que muda por fonte
   * (link do YouTube x biblioteca, título e dica do bloco "tocador") é alternado aqui.
   */
  function syncPanes() {
    const src = sourceGroup.value;
    paneSpotify.hidden = src !== "spotify";
    if (isTocadorSource(src)) {
      paneYoutube.hidden = false;
      paneYoutube.classList.remove("is-offscreen");
    } else if (ytMode === "player") {
      paneYoutube.hidden = false;
      paneYoutube.classList.add("is-offscreen");
    } else {
      paneYoutube.hidden = true;
      paneYoutube.classList.remove("is-offscreen");
    }
    if (isTocadorSource(src)) syncTocadorPanel(src);
    tlRefresh(); // v2.4.1 (definida na seção do YouTube; syncPanes só roda após a montagem, em startApp/boot)
  }

  function onSourceChange(source) {
    const show = isTocadorSource(source) ? paneYoutube : paneSpotify;
    withTransition("source", syncPanes, () => playEnter(show));
    store.set(LS.source, source);
    scheduler.refresh();
    scheduler.wake();
    ensureProgressLoop();
  }

  // ======================================================================
  // 15. Spotify
  // ======================================================================
  const sp = {
    connected: null, // null = ainda desconhecido
    reason: null, // ok | reconectar | rede | sem_config | sem_token (do /api/spotify/status)
    problem: null, // { codigo, error, src } — última falha da API (src: status | read | cmd)
    volPend: false, // o volume da música ainda não voltou ao normal depois de um anúncio
    alert: null, // chave de SP_ALERTAS mostrada no card "Conecte o Spotify"
    redirectUri: "", // Redirect URI do servidor (mostrado no erro "redirect")
    connecting: false,
    back: "", // volta do login a tratar quando o app já estiver liberado (nocfg)
    deviceId: null,
    autoTried: null, // último dispositivo ativado automaticamente
    playing: false,
    hold: 0, // até quando ignorar o "playing" do servidor (após play/pause local)
    npKey: "",
    anchor: { progress: 0, duration: 0, at: 0 },
    devicesSig: "",
    devicesLoading: false,
    devNote: { failed: "", allRestricted: false, anyRestricted: false },
    lastStatusCheck: 0,
    cmdBusy: false,
    endKicked: false,
    noticeSig: "",
    lampSig: "",
    calloutSig: "",
    alertSig: "",
  };
  const spotifyPlayUI = playToggle(btnSpotifyPlay, spotifyPlayIcon);
  const spotifyActive = () => sourceGroup.value === "spotify" && sp.connected === true && musicVisible();

  // ---- Textos por causa (o servidor manda o texto pronto; estes são o reserva e os títulos) ----
  const SP_PROBLEMA = {
    premium: {
      lamp: "Sem acesso",
      title: "A conta não tem acesso ao Spotify",
      text: "A conta precisa ser Premium e ser a dona do app ou estar em User Management no painel do Spotify.",
    },
    sem_dispositivo: {
      lamp: "App fechado",
      title: "Nenhum aparelho do Spotify disponível",
      text: "Abra o Spotify no PC da loja e dê play uma vez.",
    },
    reconectar: {
      lamp: "Reconectar",
      title: "Reconecte o Spotify",
      text: "A autorização do Spotify não vale mais. Conecte de novo para voltar a tocar.",
    },
    limite: {
      lamp: "Limite",
      title: "O Spotify pediu uma pausa",
      text: "Foram muitos pedidos seguidos. Aguarde alguns instantes.",
    },
    indisponivel: {
      lamp: "Instável",
      title: "Spotify indisponível agora",
      text: "O Spotify não respondeu. O painel tenta de novo sozinho.",
    },
  };
  const SP_REDE = {
    lamp: "Sem conexão",
    title: "Sem conexão com o Spotify",
    text: "O computador da loja está sem internet ou o Spotify está fora do ar. O painel tenta de novo sozinho.",
  };
  const SP_VOLUME_PENDENTE = {
    title: "O volume da música ainda está baixo",
    text: "Depois do último anúncio o Spotify não voltou ao volume de antes. O Proclamare tenta de novo sozinho; se preferir, ajuste o volume abaixo.",
  };

  /** Códigos de aviso de música no anúncio (o servidor manda também o texto pronto). */
  const SP_AVISO_MUSICA_TEXTO = {
    musica_nao_abaixada: "A música do Spotify não abaixou durante o anúncio.",
    musica_nao_restaurada: "O volume da música não voltou ao normal. O Proclamare tenta de novo sozinho por até 30 minutos.",
  };

  // Card "Conecte o Spotify" conforme o motivo do status (reason)
  const SP_CALLOUT = {
    sem_token: {
      title: "Conecte o Spotify",
      text: "Conecte a conta Spotify Premium que vai tocar na loja. A reprodução sai no Spotify já aberto no computador da loja — não neste navegador.",
      connect: "Conectar Spotify",
      primary: "connect",
    },
    sem_config: {
      title: "Configure o Spotify",
      text: "Falta o Client ID e o Client Secret do aplicativo criado em developer.spotify.com/dashboard. Cole os dois em Configurar Spotify e depois conecte a conta.",
      connect: "Conectar Spotify",
      primary: "configure",
    },
    reconectar: {
      title: "Reconecte o Spotify",
      text: "A autorização do Spotify venceu ou foi cancelada (ela vale por cerca de 6 meses). É só conectar de novo; o Client ID e o Secret continuam salvos.",
      connect: "Reconectar Spotify",
      primary: "connect",
    },
  };

  // Motivo da última tentativa de conectar (volta do /spotify/login e /spotify/callback)
  const SP_ALERTAS = {
    nocfg: {
      title: "Falta configurar o Spotify",
      text: "Cole o Client ID e o Client Secret do aplicativo do Spotify em Configurar Spotify e conecte de novo.",
      info: true,
    },
    local: {
      title: "Conecte pelo computador da loja",
      text: () => "O Spotify só aceita o login a partir do endereço http://127.0.0.1:" + (window.location.port || "8502") + ", aberto no próprio computador da loja.",
      info: true,
    },
    rate: {
      title: "Muitas tentativas de conexão",
      text: "Espere cerca de um minuto e clique em Conectar Spotify de novo.",
      info: true,
    },
    negado: {
      title: "A conexão foi recusada no Spotify",
      text: "A autorização foi cancelada ou recusada. Clique em Conectar Spotify e escolha Aceitar.",
    },
    state: {
      title: "O pedido de conexão expirou",
      text: "Isso acontece quando a tela do Spotify fica aberta por muito tempo ou a página é recarregada. Clique em Conectar Spotify para tentar de novo.",
    },
    credenciais: {
      title: "O Spotify não aceitou o Client ID ou o Client Secret",
      text: "Confira os dois códigos em Configurar Spotify. Copie de novo em developer.spotify.com/dashboard (Settings do app e View client secret).",
    },
    rede: {
      title: "Não foi possível falar com o Spotify",
      text: "Confira a internet do computador da loja e tente de novo.",
    },
    redirect: {
      title: "INVALID_CLIENT: Invalid redirect URI",
      text: "O endereço de retorno cadastrado no painel do Spotify não é o do Proclamare. No app, em Settings, adicione em Redirect URIs exatamente este endereço e salve:",
      code: true,
    },
  };

  const spotifyAlert = $("spotify-alert");
  const spotifyAlertTitle = $("spotify-alert-title");
  const spotifyAlertText = $("spotify-alert-text");
  const spotifyAlertCode = $("spotify-alert-code");
  const spotifyCalloutTitle = $("spotify-callout-title");
  const spotifyCalloutText = $("spotify-callout-text");
  const btnSpotifyConfigure = $("btn-spotify-configure");
  const spotifyNotice = $("spotify-notice");
  const spotifyNoticeTitle = $("spotify-notice-title");
  const spotifyNoticeText = $("spotify-notice-text");
  const spotifyNoticeIcon = spotifyNotice.querySelector("use");
  const btnSpotifyNoticeAction = $("btn-spotify-notice-action");
  const spotifyDeviceNote = $("spotify-device-note");
  const lampSpotifyTile = $("lamp-spotify");

  function showSpotifyState(state) {
    // state: loading | disconnected | connected
    const map = { loading: spotifyLoading, disconnected: spotifyDisconnected, connected: spotifyConnected };
    Object.keys(map).forEach((k) => {
      const should = k === state;
      if (map[k].hidden === should) {
        map[k].hidden = !should;
        if (should && k !== "loading") playEnter(map[k]);
      }
    });
  }

  /** O problema mais importante agora (a lâmpada, o aviso do painel e o card usam o mesmo). */
  function spotifyTopProblem() {
    // "reconectar" vale mais que tudo; depois a falta de internet; depois o erro da API
    const p = sp.problem;
    if (p && p.codigo === "reconectar") {
      return { kind: "reconectar", ...SP_PROBLEMA.reconectar, text: p.error || SP_PROBLEMA.reconectar.text };
    }
    if (sp.reason === "rede") return { kind: "rede", ...SP_REDE };
    if (p) {
      const t = SP_PROBLEMA[p.codigo] || SP_PROBLEMA.indisponivel;
      return { kind: p.codigo, ...t, text: p.error || t.text };
    }
    return null;
  }

  function renderSpotifyLamp() {
    let state = "off";
    let label = "Desconectado";
    let tip = "";
    if (!sp.connected) {
      if (sp.reason === "reconectar") {
        state = "alert"; label = "Reconectar"; tip = SP_CALLOUT.reconectar.text;
      } else if (sp.reason === "sem_config") {
        label = "Configurar"; tip = "Falta o Client ID e o Client Secret do Spotify.";
      }
    } else {
      const top = spotifyTopProblem();
      if (top) { state = "alert"; label = top.lamp; tip = top.title + ". " + top.text; }
      else { state = "on"; label = "Conectado"; }
    }
    const sig = state + "|" + label + "|" + tip;
    if (sig === sp.lampSig) return;
    sp.lampSig = sig;
    setLamp(lampSpotifyBulb, state);
    setText(lampSpotifyLabel, label);
    if (tip) lampSpotifyTile.setAttribute("title", tip); else lampSpotifyTile.removeAttribute("title");
  }

  /** Faixa de aviso no topo do painel conectado. */
  function renderSpotifyNotice() {
    let view = null;
    if (sp.connected === true) {
      const top = spotifyTopProblem();
      if (top) {
        const action = top.kind === "reconectar" ? { id: "connect", label: "Reconectar Spotify" }
          : top.kind === "sem_dispositivo" ? { id: "devices", label: "Atualizar aparelhos" } : null;
        view = { tone: "warn", title: top.title, text: top.text, action };
      } else if (sp.volPend) {
        view = { tone: "info", title: SP_VOLUME_PENDENTE.title, text: SP_VOLUME_PENDENTE.text, action: null };
      }
    }
    const sig = view ? [view.tone, view.title, view.text, view.action ? view.action.id : ""].join("\u0001") : "";
    if (sig === sp.noticeSig) return;
    const wasHidden = spotifyNotice.hidden;
    sp.noticeSig = sig;
    if (!view) { spotifyNotice.hidden = true; return; }
    spotifyNotice.classList.toggle("notice--info", view.tone === "info");
    spotifyNoticeIcon.setAttribute("href", view.tone === "info" ? "#i-info" : "#i-alert");
    setText(spotifyNoticeTitle, view.title);
    setText(spotifyNoticeText, view.text);
    btnSpotifyNoticeAction.hidden = !view.action;
    if (view.action) {
      btnSpotifyNoticeAction.dataset.action = view.action.id;
      setText(btnSpotifyNoticeAction, view.action.label);
    }
    spotifyNotice.hidden = false;
    if (wasHidden) playEnter(spotifyNotice);
  }

  /** Card "Conecte o Spotify": título, texto e botão principal conforme o motivo. */
  function renderSpotifyCallout() {
    if (sp.connected !== false) return;
    const c = SP_CALLOUT[sp.reason] || SP_CALLOUT.sem_token;
    const text = c.text + (isRemote() ? " Este passo é feito no computador da loja." : "");
    const sig = [sp.reason, text].join("\u0001");
    if (sig === sp.calloutSig) return;
    sp.calloutSig = sig;
    setText(spotifyCalloutTitle, c.title);
    setText(spotifyCalloutText, text);
    setText(btnSpotifyConnect, c.connect);
    const connectFirst = c.primary === "connect";
    btnSpotifyConnect.classList.toggle("btn--primary", connectFirst);
    btnSpotifyConnect.classList.toggle("btn--text", !connectFirst);
    btnSpotifyConfigure.classList.toggle("btn--primary", !connectFirst);
    btnSpotifyConfigure.classList.toggle("btn--text", connectFirst);
    spotifyDisconnected.dataset.primary = c.primary; // o CSS põe o botão principal primeiro
  }

  /** Motivo da última tentativa de conectar (some quando a conexão dá certo). */
  function renderSpotifyAlert() {
    // "falta configurar" já está dito no próprio card quando o status é sem_config: não repete
    const redundante = sp.alert === "nocfg" && sp.reason === "sem_config";
    const view = sp.alert && sp.connected !== true && !redundante ? SP_ALERTAS[sp.alert] : null;
    const text = view ? (typeof view.text === "function" ? view.text() : view.text) : "";
    const code = view && view.code
      ? sp.redirectUri || "http://127.0.0.1:" + (window.location.port || "8502") + "/spotify/callback"
      : "";
    const sig = view ? [sp.alert, text, code].join("\u0001") : "";
    if (sig === sp.alertSig) return;
    sp.alertSig = sig;
    if (!view) { spotifyAlert.hidden = true; return; }
    setText(spotifyAlertTitle, view.title);
    setText(spotifyAlertText, text);
    setText(spotifyAlertCode, code);
    spotifyAlertCode.hidden = !code;
    spotifyAlert.classList.toggle("notice--info", view.info === true);
    spotifyAlert.hidden = false;
  }

  function renderSpotifyState() {
    if (sp.connected === null) return;
    renderSpotifyLamp();
    renderSpotifyNotice();
    renderSpotifyCallout();
    renderSpotifyAlert();
  }

  function showSpotifyAlert(kind) {
    sp.alert = SP_ALERTAS[kind] ? kind : null;
    if (kind === "redirect") loadRedirectUri();
    renderSpotifyAlert();
  }

  /** Busca o Redirect URI cadastrado no servidor para mostrá-lo no erro "redirect". */
  async function loadRedirectUri() {
    if (isRemote() || !pode("spotify_config")) return; // v2.8: GET /api/spotify/config é só do ADM
    try {
      const { data } = await getJSON("/api/spotify/config", { timeout: 6000 });
      if (typeof data.redirect_uri === "string" && /^http:\/\/[^\s]{1,200}$/.test(data.redirect_uri)) {
        sp.redirectUri = data.redirect_uri;
        renderSpotifyAlert();
      }
    } catch (e) { /* mostra o endereço padrão */ }
  }

  /** Registra a falha de uma resposta do Spotify (error/codigo). Devolve o código, ou "" se não houver. */
  function noteSpotifyFailure(data, src) {
    const codigo = data && typeof data.codigo === "string" && SP_CODIGOS.includes(data.codigo) ? data.codigo : "";
    if (!codigo) return "";
    sp.problem = { codigo, error: str(data.error, 200), src };
    renderSpotifyState();
    return codigo;
  }

  /** Um comando passou: qualquer falha anterior da API deixou de valer. */
  function noteSpotifyCommandOk() {
    if (!sp.problem) return;
    sp.problem = null;
    renderSpotifyState();
  }

  /** Uma leitura passou: só desfaz falha de leitura (a de comando continua até um comando passar). */
  function noteSpotifyReadOk() {
    if (!sp.problem || sp.problem.src !== "read") return;
    sp.problem = null;
    renderSpotifyState();
  }

  function setSpotifyConnected(connected, deviceId) {
    const changed = sp.connected !== connected;
    sp.connected = connected;
    if (typeof deviceId === "string" && DEVICE_RE.test(deviceId)) sp.deviceId = deviceId;
    if (connected && sp.alert) sp.alert = null; // conectou: o motivo antigo não vale mais
    renderSpotifyState();
    if (!changed) return;
    showSpotifyState(connected ? "connected" : "disconnected");
    if (connected) {
      loadSpotifyDevices();
      scheduler.kick("spotify-now");
      scheduler.kick("sp-atalhos");
    }
    scheduler.refresh();
    ensureProgressLoop();
  }

  /** Aplica a resposta de /api/spotify/status (estado, motivo e último resultado da API). */
  function applySpotifyStatus(data) {
    const connected = data.connected === true;
    let reason = typeof data.reason === "string" && SP_REASONS.includes(data.reason) ? data.reason : "";
    // coerência: conectado só com ok|rede; desconectado nunca com ok|rede
    if (connected && reason !== "rede") reason = "ok";
    if (!connected && (!reason || reason === "ok" || reason === "rede")) reason = "sem_token";
    sp.reason = reason;
    const codigo = SP_CODIGOS.includes(data.api_codigo) ? data.api_codigo : "indisponivel";
    sp.problem = connected && data.api_ok === false ? { codigo, error: str(data.api_error, 200), src: "status" } : null;
    sp.volPend = connected && data.volume_pendente === true;
    // v2.8.7: o servidor baixou o Spotify para o teto (~1 min no status); só mexe no DOM se o texto mudou
    const de = data.volume_corrigido_de;
    const para = Number.isInteger(data.volume_corrigido_para) && data.volume_corrigido_para >= 0 && data.volume_corrigido_para < de
      ? data.volume_corrigido_para : VOL_TETO; // sem o campo (ou inválido): 70
    const msgTeto = connected && Number.isInteger(de) && de > VOL_TETO && de <= 100
      ? "O Spotify estava em " + de + "% e foi baixado para " + para + "% para proteger as caixas." : "";
    if (spotifyVolumeCorrigido.textContent !== msgTeto) setText(spotifyVolumeCorrigido, msgTeto);
    spotifyVolumeCorrigido.hidden = msgTeto === "";
    setSpotifyConnected(connected, data.device_id);
  }

  async function refreshSpotifyStatus() {
    sp.lastStatusCheck = Date.now();
    try {
      const { data } = await getJSON("/api/spotify/status", { timeout: 8000 });
      applySpotifyStatus(data);
    } catch (e) {
      // erro de rede NÃO é "desconectado": mantém o último estado e tenta de novo
      if (sp.connected === null) {
        // escreve à mão: invalida a assinatura da lâmpada para o próximo render (que pode ser igual
        // ao de antes desta partida) sempre reescrever
        sp.lampSig = SIG_REINICIO;
        setLamp(lampSpotifyBulb, "alert");
        setText(lampSpotifyLabel, "Sem conexão");
      }
    }
  }

  /**
   * "Conectar Spotify": antes de sair da página confere se o Client ID/Secret já foram salvos
   * (sem eles o servidor não tem para onde mandar o login). Sem config abre "Configurar Spotify".
   */
  async function startSpotifyConnect() {
    // aparelho remoto não conecta o Spotify: o login só vale no PC da loja
    if (!pode("spotify_config")) return; // v2.8: conectar o Spotify é do ADM (o botão nem aparece para os outros)
    if (isRemote()) { toast(REMOTE_SPOTIFY_MSG, "info"); return; }
    if (sp.connecting) return;
    sp.connecting = true;
    btnSpotifyConnect.setAttribute("aria-disabled", "true");
    btnSpotifyConnect.setAttribute("aria-busy", "true");
    try {
      let configured = true; // se a conferência falhar, o servidor decide (ele redireciona com o motivo)
      try {
        const { ok, data } = await getJSON("/api/spotify/config", { timeout: 6000 });
        if (ok && data.configured === false) configured = false;
      } catch (e) { /* segue */ }
      if (!configured) {
        showSpotifyAlert("nocfg");
        openSettings(undefined, { aviso: SP_ALERTAS.nocfg.text });
        return;
      }
      sp.alert = null;
      renderSpotifyAlert();
      window.location.href = "/spotify/login";
    } finally {
      sp.connecting = false;
      btnSpotifyConnect.removeAttribute("aria-disabled");
      btnSpotifyConnect.removeAttribute("aria-busy");
    }
  }
  btnSpotifyConnect.addEventListener("click", startSpotifyConnect);

  btnSpotifyNoticeAction.addEventListener("click", () => {
    const action = btnSpotifyNoticeAction.dataset.action;
    if (action === "connect") startSpotifyConnect();
    else if (action === "devices") focusSpotifyDevices();
  });

  /** Atualiza a lista e leva o foco ao seletor de aparelho. */
  function focusSpotifyDevices() {
    loadSpotifyDevices();
    spotifyDeviceSelect.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    spotifyDeviceSelect.focus({ preventScroll: true });
  }

  /** Aviso (toast) para a falha de um comando/ativação, com atalho para o que resolve. */
  function toastSpotifyFailure(data, fallback) {
    if (data && data.codigo === "teste_tocando") { // v2.8.10: música bloqueada durante o teste das caixas
      toast(typeof data.error === "string" && data.error ? str(data.error, 200) : TESTE_MUSICA_MSG, "info");
      return;
    }
    const codigo = noteSpotifyFailure(data, "cmd");
    const msg = typeof data.error === "string" && data.error ? data.error : fallback;
    const opts = {};
    if (codigo === "reconectar") opts.action = { label: "Reconectar", onClick: startSpotifyConnect };
    else if (codigo === "sem_dispositivo") opts.action = { label: "Ver aparelhos", onClick: focusSpotifyDevices };
    if (codigo === "premium") opts.duration = 10000;
    toast(msg, codigo === "limite" ? "warn" : "error", opts);
    // 401/reconectar: confere já o status (a lâmpada e o card acompanham)
    if (codigo === "reconectar") refreshSpotifyStatus();
  }

  /** Aviso de música que o anúncio traz (musica_aviso). Devolve o texto, ou "" se não houver. */
  function spotifyAvisoMusica(data) {
    const code = typeof data.musica_aviso === "string" ? data.musica_aviso : "";
    if (!SP_AVISOS_MUSICA.includes(code)) return "";
    const text = typeof data.musica_aviso_texto === "string" && data.musica_aviso_texto
      ? str(data.musica_aviso_texto, 200) : SP_AVISO_MUSICA_TEXTO[code];
    // o servidor segue tentando restaurar: reconfere logo, para o aviso do painel aparecer
    if (code === "musica_nao_restaurada") setTimeout(refreshSpotifyStatus, 1500);
    return text;
  }

  // ---- Dispositivos ----
  const isValidDevice = (d) => d && typeof d.id === "string" && DEVICE_RE.test(d.id);
  /** Aparelho restrito (is_restricted) não aceita controle remoto: fica desabilitado na lista. */
  const isRestrictedDevice = (d) => d.is_restricted === true;
  /** supports_volume === false: toca, mas o Spotify não deixa abaixar o volume. */
  const lacksVolume = (d) => d.supports_volume === false;

  /** `failed`: texto do erro ao listar ("" = deu certo). */
  function renderDevices(devices, failed) {
    const sig = JSON.stringify([failed, devices.map((d) => [d.id, d.name, d.type, d.is_active, d.is_restricted, d.supports_volume])]);
    if (sig === sp.devicesSig) return; // nada mudou: sem re-render
    sp.devicesSig = sig;

    const valid = devices.filter(isValidDevice);
    const usable = valid.filter((d) => !isRestrictedDevice(d));
    const frag = document.createDocumentFragment();
    let selectedId = "";
    if (!valid.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = failed ? "Erro ao buscar dispositivos" : "— nenhum encontrado —";
      frag.appendChild(opt);
    } else if (!usable.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "— nenhum aparelho pode ser controlado —";
      frag.appendChild(opt);
    }
    valid.forEach((d) => {
      const opt = document.createElement("option");
      opt.value = d.id;
      const kind = typeof d.type === "string" && d.type ? " · " + d.type : "";
      const restricted = isRestrictedDevice(d);
      let sufixo = "";
      if (restricted) sufixo = " — restrito";
      else if (lacksVolume(d)) sufixo = " — sem volume";
      opt.textContent = String(d.name || "Dispositivo") + kind + (d.is_active && !restricted ? " (ativo agora)" : "") + sufixo;
      opt.dataset.name = String(d.name || "");
      if (lacksVolume(d)) opt.dataset.novol = "1";
      if (restricted) opt.disabled = true;
      frag.appendChild(opt);
    });
    const active = usable.find((d) => d.is_active);
    if (active) selectedId = active.id;
    if (!selectedId && sp.deviceId && usable.some((d) => d.id === sp.deviceId)) selectedId = sp.deviceId;
    // sem ativo nem salvo: o <select> mostraria a 1ª opção; trata-a como escolhida
    if (!selectedId && usable.length) selectedId = usable[0].id;
    spotifyDeviceSelect.replaceChildren(frag);
    if (selectedId) spotifyDeviceSelect.value = selectedId;
    spotifyDeviceHint.classList.toggle("is-attention", !valid.length);
    sp.devNote = { failed, allRestricted: valid.length > 0 && !usable.length, anyRestricted: valid.length > usable.length };
    updateDeviceNote();
    // O 'change' nunca dispara para o que já aparece selecionado: sem isto o
    // servidor ficaria sem device salvo (play dá 400 e a música não abaixa).
    if (selectedId && selectedId !== sp.deviceId && selectedId !== sp.autoTried) {
      sp.autoTried = selectedId; // uma tentativa por dispositivo (evita laço de erros)
      activateDevice(selectedId, selectedName(selectedId), true);
    }
  }

  /** Explica, abaixo do seletor, o que limita o aparelho escolhido (restrito, sem volume, erro). */
  function updateDeviceNote() {
    const n = sp.devNote;
    const opt = spotifyDeviceSelect.selectedOptions[0];
    let text = "";
    if (n.failed) text = n.failed;
    else if (n.allRestricted) text = "Todos os aparelhos encontrados são restritos: o Spotify não deixa controlá-los. Abra o Spotify no PC da loja e dê play uma vez.";
    else if (opt && opt.dataset.novol === "1") text = "Este aparelho não aceita controle de volume: a música toca nele, mas não é abaixada durante os anúncios.";
    else if (n.anyRestricted) text = "Aparelhos restritos (desabilitados na lista) não aceitam controle remoto do Spotify.";
    setText(spotifyDeviceNote, text);
    spotifyDeviceNote.hidden = !text;
  }

  function selectedName(id) {
    for (const opt of spotifyDeviceSelect.options) {
      if (opt.value === id) return opt.dataset.name || "dispositivo";
    }
    return "dispositivo";
  }

  /** Salva o dispositivo no servidor (/activate). `auto` = sem aviso de sucesso. */
  async function activateDevice(id, name, auto) {
    if (!DEVICE_RE.test(id)) return;
    spotifyDeviceSelect.disabled = true;
    try {
      const { ok, data } = await postJSON("/api/spotify/activate", { device_id: id });
      if (ok && data.ok) {
        sp.deviceId = id;
        const warning = typeof data.warning === "string" ? str(data.warning, 220) : "";
        if (warning) {
          // o aparelho ficou salvo, mas algo ficou pela metade (não transferiu, sem volume...)
          toast(warning, "warn", { duration: 9000 });
        } else if (data.transferred === false) {
          toast("O aparelho " + name + " ficou salvo, mas a música ainda não passou para ele. Dê play nele uma vez.", "warn", { duration: 9000 });
        } else {
          if (!auto) toast("Dispositivo ativo: " + name + ".", "success");
          if (data.transferred === true) noteSpotifyCommandOk();
        }
        scheduler.kick("spotify-now");
      } else {
        toastSpotifyFailure(data, "Não foi possível ativar esse dispositivo. Abra o Spotify nele e tente de novo.");
        if (!auto) loadSpotifyDevices();
      }
    } catch (e) {
      toast("Sem resposta do servidor ao ativar o dispositivo.", "error");
    } finally {
      spotifyDeviceSelect.disabled = false;
    }
  }

  async function loadSpotifyDevices() {
    if (sp.devicesLoading) return;
    sp.devicesLoading = true;
    btnSpotifyRefreshDevices.classList.add("is-loading");
    btnSpotifyRefreshDevices.setAttribute("aria-busy", "true");
    try {
      const { data } = await getJSON("/api/spotify/devices", { timeout: 10000 });
      if (data.ok && Array.isArray(data.devices)) {
        noteSpotifyReadOk();
        renderDevices(data.devices, "");
      } else {
        noteSpotifyFailure(data, "read");
        renderDevices([], str(data.error, 200) || "Não foi possível listar os aparelhos agora.");
      }
    } catch (e) {
      renderDevices([], "Sem resposta do servidor ao listar os aparelhos.");
    } finally {
      sp.devicesLoading = false;
      btnSpotifyRefreshDevices.classList.remove("is-loading");
      btnSpotifyRefreshDevices.removeAttribute("aria-busy");
    }
  }

  btnSpotifyRefreshDevices.addEventListener("click", loadSpotifyDevices);

  spotifyDeviceSelect.addEventListener("change", () => {
    const id = spotifyDeviceSelect.value;
    sp.autoTried = id; // escolha manual: a automática não repete
    updateDeviceNote();
    activateDevice(id, selectedName(id), false);
  });

  // ---- Tocando agora ----
  /** Define a capa (ou volta ao ícone) sem reaplicar o mesmo src. */
  function setCover(url) {
    const current = spotifyCoverImg.dataset.src || "";
    if ((url || "") === current) return;
    spotifyCoverImg.dataset.src = url || "";
    spotifyCoverImg.classList.remove("is-loaded");
    if (!url) {
      spotifyCoverImg.hidden = true;
      spotifyCoverImg.removeAttribute("src");
      return;
    }
    spotifyCoverImg.hidden = false;
    spotifyCoverImg.src = url;
  }
  spotifyCoverImg.addEventListener("load", () => spotifyCoverImg.classList.add("is-loaded"));
  spotifyCoverImg.addEventListener("error", () => {
    spotifyCoverImg.hidden = true;
    spotifyCoverImg.classList.remove("is-loaded");
  });

  const spotifyVol = bindVolume(spotifyVolume, spotifyVolumeOut, (value, final) => {
    spotifyCommand("/api/spotify/volume", { value }, { quiet: !final });
  }, $("spotify-volume-aviso"));

  /** Envia um comando ao Spotify. Devolve true em sucesso; avisa o usuário em erro. */
  async function spotifyCommand(path, body, opts) {
    const o = opts || {};
    try {
      const { ok, data } = await postJSON(path, body || {});
      if (ok && data.ok) {
        noteSpotifyCommandOk();
        return true;
      }
      // o servidor manda o texto pronto por causa (error) e um código fixo (codigo)
      if (o.quiet && data.codigo === "teste_tocando") return false;
      if (o.quiet) noteSpotifyFailure(data, "cmd");
      else toastSpotifyFailure(data, "O Spotify não aceitou o comando. Confira se o app está aberto no computador da loja.");
    } catch (e) {
      if (!o.quiet) toast("Sem resposta do servidor.", "error");
    }
    return false;
  }

  function applySpotifyNow(d) {
    const title = (typeof d.title === "string" && d.title) || (typeof d.track === "string" && d.track) || "";
    const artists = typeof d.artists === "string" ? d.artists : "";
    const image = safeImageUrl(d.image);
    const device = typeof d.device === "string" ? d.device : "";
    const hasTrack = !!title;

    const key = [title, artists, image || "", device].join("\u0001");
    if (key !== sp.npKey) { // só mexe no DOM quando algo mudou
      const trackChanged = !sp.npKey || sp.npKey.split("\u0001")[0] !== title;
      sp.npKey = key;
      setText(spotifyNowPlaying, hasTrack ? title : "Nada tocando");
      setText(spotifyNpArtists, hasTrack ? artists : "Busque uma música ou playlist abaixo.");
      setText(spotifyNpDevice, device ? "Tocando em " + device : "Spotify");
      spotifyNpCard.classList.toggle("is-idle", !hasTrack);
      setCover(image);
      if (trackChanged && hasTrack) playEnter(spotifyCover);
      sp.endKicked = false;
    }

    const duration = isNum(d.duration_ms) ? Math.max(0, d.duration_ms) : 0;
    sp.anchor = { progress: isNum(d.progress_ms) ? Math.max(0, d.progress_ms) : 0, duration, at: performance.now() };
    setText(spotifyTimeTotal, duration ? formatTime(duration) : "0:00");
    spotifyProgress.setAttribute("aria-valuemax", String(Math.floor(duration / 1000)));

    // logo após um play/pause local, o "playing" do servidor pode estar defasado
    sp.playing = performance.now() < sp.hold ? sp.playing : !!d.playing;
    spotifyPlayUI.set(sp.playing);
    spotifyVol.set(d.volume);
    renderProgress(true);
    ensureProgressLoop();
  }

  async function pollSpotifyNow() {
    try {
      const { data } = await getJSON("/api/spotify/now-playing", { timeout: 8000 });
      if (data.ok === false) {
        // falha real (v2.4.2): mostra a causa e reconfere a conexão (sem martelar o servidor)
        const codigo = noteSpotifyFailure(data, "read");
        // causa que não se resolve sozinha: o cartão não pode seguir afirmando que algo toca
        // (título, barra e botão voltam ao "nada tocando"); em limite/rede mantém a última faixa
        if (codigo === "premium" || codigo === "sem_dispositivo" || codigo === "reconectar") applySpotifyNow({});
        const espera = codigo === "reconectar" ? 4000 : 15000;
        if (Date.now() - sp.lastStatusCheck > espera) refreshSpotifyStatus();
        return;
      }
      noteSpotifyReadOk();
      applySpotifyNow(data);
    } catch (e) { /* silencioso: tenta no próximo ciclo */ }
  }

  // ---- Barra de progresso interpolada com requestAnimationFrame ----
  let rafId = 0;
  let lastRatio = -1;
  let lastSecond = -1;

  function progressNow() {
    const a = sp.anchor;
    if (!a.duration) return 0;
    const elapsed = sp.playing ? performance.now() - a.at : 0;
    return clamp(a.progress + elapsed, 0, a.duration);
  }

  function renderProgress(force) {
    const a = sp.anchor;
    const p = progressNow();
    const ratio = a.duration ? p / a.duration : 0;
    if (force || Math.abs(ratio - lastRatio) >= 0.0004) {
      lastRatio = ratio;
      spotifyProgressFill.style.setProperty("transform", "scaleX(" + ratio.toFixed(4) + ")");
    }
    const sec = Math.floor(p / 1000);
    if (force || sec !== lastSecond) {
      lastSecond = sec;
      setText(spotifyTimeElapsed, formatTime(p));
      spotifyProgress.setAttribute("aria-valuenow", String(sec));
      spotifyProgress.setAttribute("aria-valuetext", a.duration ? falado(p / 1000) + " de " + falado(a.duration / 1000) : "Nada tocando");
    }
    // fim da faixa: pede o estado novo ao servidor (uma vez por faixa)
    if (sp.playing && a.duration && p >= a.duration - 150 && !sp.endKicked) {
      sp.endKicked = true;
      setTimeout(() => scheduler.kick("spotify-now"), 800);
    }
  }

  function progressTick() {
    rafId = 0;
    renderProgress(false);
    if (sp.playing && spotifyActive() && !document.hidden) rafId = requestAnimationFrame(progressTick);
  }

  function ensureProgressLoop() {
    if (!rafId && sp.playing && spotifyActive() && !document.hidden) {
      rafId = requestAnimationFrame(progressTick);
    }
  }

  // ---- Transporte ----
  /** Congela o progresso no ponto atual e inverte o estado (feedback imediato). */
  function setSpotifyPlayingLocal(playing) {
    sp.anchor = { progress: progressNow(), duration: sp.anchor.duration, at: performance.now() };
    sp.playing = playing;
    sp.hold = performance.now() + 1500;
    spotifyPlayUI.set(playing);
    renderProgress(true);
    ensureProgressLoop();
  }

  btnSpotifyPlay.addEventListener("click", async () => {
    if (sp.cmdBusy) return;
    sp.cmdBusy = true;
    const was = sp.playing;
    setSpotifyPlayingLocal(!was);
    const ok = await spotifyCommand(was ? "/api/spotify/pause" : "/api/spotify/play", {});
    if (!ok) setSpotifyPlayingLocal(was); // desfaz o otimismo
    sp.cmdBusy = false;
    setTimeout(() => scheduler.kick("spotify-now"), 1500);
  });

  btnSpotifyNext.addEventListener("click", async () => {
    await spotifyCommand("/api/spotify/next", {});
    setTimeout(() => scheduler.kick("spotify-now"), 450);
  });
  btnSpotifyPrev.addEventListener("click", async () => {
    await spotifyCommand("/api/spotify/previous", {});
    setTimeout(() => scheduler.kick("spotify-now"), 450);
  });

  // ---- Busca ----
  let searchCtrl = null;
  let searchSeq = 0;

  function resultsMessage(text) {
    const p = document.createElement("p");
    p.className = "results__message";
    p.textContent = text;
    spotifyResults.replaceChildren(p);
  }

  function resultsSkeleton() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 4; i++) {
      const s = document.createElement("div");
      s.className = "skeleton skeleton--row";
      frag.appendChild(s);
    }
    const wrap = document.createElement("div");
    wrap.className = "skeleton-group";
    wrap.setAttribute("aria-hidden", "true");
    wrap.appendChild(frag);
    spotifyResults.replaceChildren(wrap);
  }

  function makeThumb(url) {
    const box = document.createElement("span");
    box.className = "thumb";
    box.appendChild(makeIcon("music"));
    const safe = safeImageUrl(url);
    if (safe) {
      const img = document.createElement("img");
      img.alt = "";
      img.width = 44;
      img.height = 44;
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("load", () => img.classList.add("is-loaded"));
      img.addEventListener("error", () => img.remove());
      img.src = safe;
      box.appendChild(img);
    }
    return box;
  }

  function makeResult(kind, item, index) {
    const li = document.createElement("li");
    li.className = "results__item";
    li.style.setProperty("--i", String(index));

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "result";
    btn.dataset.kind = kind;
    btn.dataset.uri = item.uri;
    btn.dataset.name = item.name;

    const text = document.createElement("span");
    text.className = "result__text";
    const title = document.createElement("span");
    title.className = "result__title";
    title.textContent = item.name;
    const sub = document.createElement("span");
    sub.className = "result__sub";
    sub.textContent = kind === "track" ? item.artists : "Playlist · " + item.owner;
    text.append(title, sub);

    const meta = document.createElement("span");
    meta.className = "result__meta";
    if (kind === "track" && isNum(item.duration_ms)) meta.appendChild(document.createTextNode(formatTime(item.duration_ms)));
    meta.appendChild(makeIcon("play"));

    btn.setAttribute("aria-label", "Tocar " + item.name + (kind === "track" && item.artists ? ", de " + item.artists : ""));
    btn.append(makeThumb(item.image), text, meta);
    li.appendChild(btn);
    return li;
  }

  function str(v, max) {
    return typeof v === "string" ? v.slice(0, max) : "";
  }

  function renderResults(data, query) {
    const tracks = (Array.isArray(data.tracks) ? data.tracks : [])
      .filter((t) => t && typeof t.uri === "string" && TRACK_URI_RE.test(t.uri) && typeof t.name === "string")
      .slice(0, 20)
      .map((t) => ({ uri: t.uri, name: str(t.name, 200), artists: str(t.artists, 200), image: t.image, duration_ms: t.duration_ms }));
    const playlists = (Array.isArray(data.playlists) ? data.playlists : [])
      .filter((p) => p && typeof p.uri === "string" && CONTEXT_URI_RE.test(p.uri) && typeof p.name === "string")
      .slice(0, 20)
      .map((p) => ({ uri: p.uri, name: str(p.name, 200), owner: str(p.owner, 120), image: p.image }));

    if (!tracks.length && !playlists.length) {
      resultsMessage("Nada encontrado para “" + truncate(query, 40) + "”.");
      return;
    }

    const frag = document.createDocumentFragment();
    const addGroup = (label, items, kind) => {
      if (!items.length) return;
      const group = document.createElement("section");
      group.className = "results__group";
      const h = document.createElement("h3");
      h.className = "results__heading";
      h.textContent = label;
      const ul = document.createElement("ul");
      ul.className = "results__list";
      items.forEach((it, i) => ul.appendChild(makeResult(kind, it, i)));
      group.append(h, ul);
      frag.appendChild(group);
    };
    addGroup("Músicas", tracks, "track");
    addGroup("Playlists", playlists, "playlist");
    spotifyResults.replaceChildren(frag);
  }

  async function doSpotifySearch() {
    const q = spotifySearch.value.trim().slice(0, 100);
    if (!q) {
      toast("Digite o nome de uma música, artista ou playlist.", "warn");
      spotifySearch.focus();
      return;
    }
    if (searchCtrl) searchCtrl.abort();
    searchCtrl = new AbortController();
    const mine = ++searchSeq;
    resultsSkeleton();
    try {
      const { ok, data } = await getJSON("/api/spotify/search?q=" + encodeURIComponent(q), { signal: searchCtrl.signal, timeout: 12000 });
      if (mine !== searchSeq) return;
      if (!ok || !data.ok) {
        noteSpotifyFailure(data, "read");
        resultsMessage(typeof data.error === "string" && data.error ? data.error : "Não foi possível buscar agora. Tente de novo em instantes.");
      } else {
        noteSpotifyReadOk();
        renderResults(data, q);
      }
    } catch (e) {
      if (mine !== searchSeq) return; // substituída por uma busca mais nova
      resultsMessage(e && e.name === "TimeoutError" ? "A busca demorou demais. Tente de novo." : "Erro na busca.");
    }
  }

  btnSpotifySearch.addEventListener("click", doSpotifySearch);
  spotifySearch.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); doSpotifySearch(); }
  });

  // Delegação: um único listener para todos os resultados
  spotifyResults.addEventListener("click", async (e) => {
    const btn = e.target.closest("button.result");
    if (!btn || !spotifyResults.contains(btn)) return;
    if (btn.getAttribute("aria-disabled") === "true") return;
    const uri = btn.dataset.uri || "";
    const body = btn.dataset.kind === "track"
      ? (TRACK_URI_RE.test(uri) ? { uri } : null)
      : (CONTEXT_URI_RE.test(uri) ? { context_uri: uri } : null);
    if (!body) return;

    btn.setAttribute("aria-disabled", "true");
    const ok = await spotifyCommand("/api/spotify/play", body);
    btn.removeAttribute("aria-disabled");
    if (ok) {
      spotifyResults.querySelectorAll(".result.is-current").forEach((el) => el.classList.remove("is-current"));
      btn.classList.add("is-current");
      toast("Tocando: " + (btn.dataset.name || "seleção"), "success", { duration: 2800 });
      setSpotifyPlayingLocal(true);
      setTimeout(() => scheduler.kick("spotify-now"), 700);
      setTimeout(() => scheduler.kick("sp-atalhos"), 2500); // v2.7: pode ter começado uma playlist que dá para salvar
    }
  });

  // ---- Retorno do /spotify/login e /spotify/callback ----
  // ?spotify=connected | nocfg | local | rate | error&motivo=negado|state|credenciais|rede|redirect
  // (lista FIXA do servidor: qualquer outro valor é ignorado)
  function handleSpotifyRedirectBack() {
    let result = null;
    let motivo = null;
    try {
      const q = new URLSearchParams(window.location.search);
      result = q.get("spotify");
      motivo = q.get("motivo");
    } catch (e) { return; }
    if (!result) return;
    try { window.history.replaceState({}, document.title, window.location.pathname); } catch (e) { /* ignora */ }
    // leva o usuário direto ao módulo de música/Spotify (sem animar: é o carregamento da página)
    activeTab = "music";
    panelAnnounce.dataset.active = "false";
    panelMusic.dataset.active = "true";
    sourceGroup.set("spotify", true);
    syncPanes();
    // (o boot() limpa avisos e fecha o diálogo; por isso os avisos só saem em startApp, via finishSpotifyRedirectBack)
    if (result === "connected") { sp.back = "connected"; return; }
    let kind = "";
    // erro sem motivo conhecido (link antigo, servidor mais velho): aviso genérico em vez de silêncio
    if (result === "error") kind = SP_BACK_MOTIVOS.includes(motivo) ? motivo : "rede";
    else if (SP_BACK_FALHAS.includes(result)) kind = result;
    if (!kind) return;
    showSpotifyAlert(kind); // o motivo fica escrito no card, mesmo depois que o aviso some
    sp.back = kind;
  }

  /** Avisos da volta do login, mostrados quando o app já está liberado (startApp). */
  function finishSpotifyRedirectBack() {
    const back = sp.back;
    sp.back = "";
    if (!back) return;
    if (back === "connected") { toast("Spotify conectado com sucesso.", "success"); return; }
    const a = SP_ALERTAS[back];
    if (!a) return;
    toast(a.title + ".", a.info ? "warn" : "error", { duration: 9000 });
    // sem config: leva direto aos campos
    if (back === "nocfg" && !isRemote()) openSettings(undefined, { aviso: a.text });
  }

  // ======================================================================
  // 16. YouTube (modo tocador x controle remoto)
  // ======================================================================
  // Long-poll curto (< limite de 6 s do servidor): cada volta do laço também serve de heartbeat.
  const YT_POLL_WAIT_S = 3;
  const YT_PLAYING = 1; // YT.PlayerState.PLAYING (constante estável da API)
  let ytMode = "control";
  let ytPlayer = null;
  let ytReady = false;
  let ytCreating = false;
  let ytPendingLoad = null;
  let ytDucking = false;
  let ytDuckTimer = 0;
  let ytUserVolume = clamp(Number.isFinite(Number(youtubeVolume.value)) ? Number(youtubeVolume.value) : 50, 0, VOL_MAX); // 0 vale 0
  let ytAlive = null; // última leitura de player_alive
  let ytLoopCtrl = null;
  let ytLastPush = 0;
  let ytPushBusy = false;
  let ytPushAgain = false;
  const YT_TITLE_IDLE = Symbol("ocioso"); // valor de ytTitle quando não há player do YouTube pronto
  let ytTitle = "";
  // --- estado do tocador para fila/playlist (só modo "Tocador da loja") ---
  const YT_ENDED = 0; // YT.PlayerState.ENDED
  const YT_NAV_GRACE_MS = 4500; // depois de uma ação do app, mudanças de item NÃO são "avanço natural"
  let ytCurList = null; // list_id em reprodução (guardado no load: a API nem sempre devolve)
  let ytLastIdx = null; // último índice conhecido na playlist
  let ytWantTries = 0; // tentativas de achar o v= na playlist (limite 5)
  let ytWantVideo = null; // v= do link: ao tocar, pula para ele dentro da playlist (uma vez)
  let ytNavAt = 0; // quando o app mexeu no player pela última vez (load/next/prev/playVideoAt)
  let ytResume = null; // {list, index}: playlist interrompida pela fila, retomada quando esvaziar
  let ytAdvancePending = false; // "Próximo" clicado durante um pop: reexecuta ao terminar
  let ytAdvancing = false; // evita pop em duplicidade (fim + erro chegam em sequência)
  let ytLastVid = null;
  let ytLastPlIdx = null;
  const YT_PL_WATCHDOG_MS = 10000; // tempo para uma playlist aparecer depois do loadPlaylist
  let ytLoadSeq = 0; // cada load invalida o watchdog do anterior
  let ytPlWatchdog = 0;
  const ytPlayUI = playToggle(btnYoutubePlay, youtubePlayIcon);
  /** YouTube e Minhas músicas usam o mesmo painel/tocador: os pollers valem para as duas fontes. */
  const youtubeActive = () => isTocadorSource(sourceGroup.value) && musicVisible();
  // Lâmpada/fila do Tocador com calma (15 s) quando o YouTube está fora de vista. v2.8: sem "musica" só vale na aba
  // Tocador do PC das caixas (GET /api/youtube/state está em ROTAS_TOCADOR_LOCAL): a fila mantém o avanço certo.
  const ytLampAtivo = () => (pode("musica") || (ytMode === "player" && auth.local)) && !youtubeActive();

  // ---- Arquivos (Minhas músicas) no <audio> oculto desta aba tocadora ----
  const audioEl = $("lib-audio");
  const tileNpYt = $("tile-np-yt");
  const ytNpHeadIcon = $("yt-np-head-icon");
  const ytNpPh = $("yt-np-ph");
  const ytNpImg = $("yt-np-img");
  const youtubeNpArtist = $("youtube-np-artist");
  const AUTOPLAY_MSG = "O navegador bloqueou a reprodução automática. Clique em Tocar nesta aba uma vez.";

  /**
   * Autoplay bloqueado. Com o painel liberado: o toast de sempre. Com a porta fechada e o Tocador tocando por trás
   * (o painel está inerte e os toasts não aparecem): um aviso NA PORTA, e o próximo clique/tecla nela retoma a
   * música (o clique é o gesto que o navegador pede).
   */
  let autoplayPendente = false;
  function avisarAutoplay() {
    if (!tocadorSobrevivendo) { toast(AUTOPLAY_MSG, "warn", { duration: 8000 }); return; }
    autoplayPendente = true;
    gateAutoplay.hidden = false;
  }
  function retomarAposGesto() {
    if (!autoplayPendente) return;
    autoplayPendente = false;
    gateAutoplay.hidden = true;
    if (fa.id) playAudio();
    else if (ytPlayer && ytReady) { try { ytPlayer.playVideo(); } catch (e) { /* o player avisa de novo */ } }
  }
  gate.addEventListener("pointerdown", retomarAposGesto);
  gate.addEventListener("keydown", retomarAposGesto);
  const fa = {
    id: null, // music_id carregado no <audio> (null = a fonte ativa é o YouTube ou nada)
    meta: null, // faixa {id, title, artista, album, tem_capa, duracao_s}
    advancing: false, // evita dois "pop" ao mesmo tempo (fim e erro chegam em sequência)
    advancePending: false, // "Próxima" clicado durante um pop: refaz ao terminar
    resolving: false, // buscando título/artista de um id que só chegou por comando
  };
  let ytLastFile = null; // último arquivo informado ao servidor (para atualizar a fila na troca)
  let npKind = "youtube"; // o que o "Tocando agora" mostra: youtube | file
  const trackCache = new Map(); // id -> faixa; alimentado pela lista, pela fila e pelo estado

  const fmtDur = (seconds) => formatTime(seconds * 1000);
  const coverUrl = (t) => (t && t.tem_capa && MUSIC_ID_RE.test(t.id) ? "/api/musicas/" + t.id + "/capa" : null);

  /** Normaliza qualquer visão de música (lista, fila, estado) em {id, title, artista, album, tem_capa, duracao_s}. */
  function makeTrack(id, title, artista, album, duracao, capa) {
    if (typeof id !== "string" || !MUSIC_ID_RE.test(id)) return null;
    const txt = (v, n) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
    const t = {
      id,
      title: txt(title, 200),
      artista: txt(artista, 200),
      album: txt(album, 200),
      duracao_s: Number.isInteger(duracao) && duracao >= 0 && duracao < 864000 ? duracao : null,
      tem_capa: capa === true,
    };
    const old = trackCache.get(id);
    trackCache.delete(id);
    trackCache.set(id, !t.title && old && old.title ? old : t);
    if (trackCache.size > 800) trackCache.delete(trackCache.keys().next().value);
    return t;
  }
  const trackFromLib = (it) => (it ? makeTrack(it.id, it.titulo, it.artista, it.album, it.duracao_s, it.tem_capa) : null);
  const trackFromQueue = (it) => (it ? makeTrack(it.music_id, it.title, it.artista, it.album, it.duracao_s, it.tem_capa) : null);

  /** Volume do YouTube E do <audio> (o "abaixar" durante o anúncio vale para os dois). */
  function applyVolumes() {
    // v2.8.7: aplica o valor que o servidor entregou (0..100); quem limita a 70 quem não é ADM é o servidor
    const v = ytDucking ? Math.min(12, ytUserVolume) : ytUserVolume;
    if (ytPlayer && ytReady) {
      try { ytPlayer.setVolume(v); } catch (e) { /* player em troca */ }
    }
    audioEl.volume = clamp(v / 100, 0, 1);
  }

  const filePlaying = () => !!fa.id && !audioEl.paused && !audioEl.ended;

  function playAudio() {
    const p = audioEl.play();
    if (p && typeof p.catch === "function") {
      p.catch((e) => {
        if (!fa.id || !e) return;
        if (e.name === "NotAllowedError") {
          avisarAutoplay();
          fileUiSync();
          pushYoutubeState();
        }
        // AbortError: uma troca de música interrompeu esta. Formato ruim chega pelo evento "error".
      });
    }
  }

  /** Toca um arquivo no <audio>; o YouTube (se estiver tocando) é pausado. `internal` = veio da fila. */
  function playFile(track, internal) {
    if (!track || !MUSIC_ID_RE.test(track.id)) return;
    if (!internal) ytResume = null; // o usuário assumiu o controle (igual ao loadYoutube)
    ytPendingLoad = null; // um vídeo que ainda esperava o player carregar perde a vez
    clearTimeout(ytPlWatchdog);
    ytLoadSeq++; // o vigia de playlist não deve avisar/avançar enquanto um arquivo toca
    if (ytPlayer && ytReady) {
      ytNavAt = Date.now();
      try { ytPlayer.pauseVideo(); } catch (e) { /* ignora */ }
    }
    fa.id = track.id;
    fa.meta = trackCache.get(track.id) || track;
    audioEl.src = "/api/musicas/" + track.id + "/audio"; // mesma origem; o cookie de sessão vai junto
    applyVolumes();
    playAudio();
    showFileNp();
    pushYoutubeState();
    if (!fa.meta.title) resolveFileMeta(track.id);
  }

  /** Para e solta o arquivo (um vídeo vai tocar, o modo mudou ou a porta de PIN fechou). */
  function stopFile() {
    if (!fa.id && !audioEl.getAttribute("src")) return;
    fa.id = null; // primeiro: eventos que chegarem durante o desmonte são ignorados
    fa.meta = null;
    audioEl.pause();
    audioEl.removeAttribute("src");
    audioEl.load();
    ytTitle = null; // força o heartbeat a redesenhar o "tocando agora" do YouTube
    ytLastVid = null;
    ytLastPlIdx = null;
    ytLastFile = null;
    setNpKind("youtube");
    setCurrentMusic(null, false);
    if (ytMode === "player") { // não deixa o título da música anterior parado na tela até o próximo heartbeat
      applyYoutubeNp("", false);
      setText(youtubeNpState, "Tocando nesta aba");
    }
  }

  function restartFile() {
    if (!fa.id) return;
    try { audioEl.currentTime = 0; } catch (e) { /* ainda sem metadados */ }
    if (audioEl.paused || audioEl.ended) playAudio();
  }

  /** Botão tocar/pausar e destaque na lista seguem o estado real do <audio>. */
  function fileUiSync() {
    const playing = filePlaying();
    ytPlayUI.set(playing);
    setCurrentMusic(fa.id, playing);
  }

  function onFileError() {
    const name = fa.meta && fa.meta.title ? "“" + truncate(fa.meta.title, 40) + "”" : "a música";
    toast("Não foi possível tocar " + name + ". Passando para a próxima.", "error");
    fileUiSync();
    pushYoutubeState();
    queueAdvance("error");
  }

  audioEl.addEventListener("playing", () => { if (fa.id) { fileUiSync(); pushYoutubeState(); } });
  audioEl.addEventListener("pause", () => { if (fa.id && !audioEl.ended) { fileUiSync(); pushYoutubeState(); } });
  audioEl.addEventListener("ended", () => {
    if (!fa.id) return;
    fileUiSync();
    pushYoutubeState();
    queueAdvance("ended");
  });
  audioEl.addEventListener("error", () => { if (fa.id) onFileError(); });

  /**
   * Fim / erro / "Próxima" com um arquivo (ou nada) em cena: próximo da fila -> retomar a playlist
   * guardada -> parar. Devolve true se algo começou a tocar.
   */
  async function queueAdvance(reason, silent) {
    if (fa.advancing) {
      if (reason === "next") fa.advancePending = true;
      return false;
    }
    fa.advancing = true;
    let started = false;
    try {
      const d = await ytQueuePop();
      if (d && d.adiado) {
        // outra música começou enquanto o limite do servidor segurava o "pop": nada a fazer
      } else if (d) {
        startQueued(d);
        started = true;
      } else if (ytResume && ytPlayer && ytReady) {
        const r = ytResume;
        ytResume = null;
        loadYoutube({ video_id: null, list_id: r.list, index: r.index, start: null }, true);
        started = true;
      } else if (reason === "error") {
        stopFile();
        applyYoutubeNp("", false);
        setText(youtubeNpState, "Tocando nesta aba");
      } else if (!silent && (reason === "next" || reason === "play")) {
        toast("A fila está vazia. Escolha músicas em Minhas músicas ou cole um link do YouTube.", "info", { duration: 4000 });
      }
    } finally {
      fa.advancing = false;
      if (fa.advancePending) {
        fa.advancePending = false;
        queueAdvance("next");
      }
    }
    return started;
  }

  /** Próximo/fim: com arquivo (ou sem player do YouTube) a fila é tratada aqui; senão, pelo ytAdvance. */
  function advance(reason, silent) {
    if (!fa.id && ytPlayer && ytReady) return ytAdvance(reason);
    return queueAdvance(reason, silent);
  }

  /** Item tirado da fila pelo servidor: arquivo -> <audio>; vídeo/playlist -> YouTube. */
  function startQueued(d) {
    if (d.file) playFile(d.file, true);
    else loadYoutube(d.yt, true);
  }

  /** Um comando "load" só trouxe o id: descobre título/artista pelo estado do servidor (ele já sabe o music_id). */
  async function resolveFileMeta(id) {
    if (fa.resolving) return;
    fa.resolving = true;
    try {
      for (let i = 0; i < 3 && fa.id === id && !(fa.meta && fa.meta.title); i++) {
        await sleep(900 + i * 900);
        if (fa.id !== id) break;
        const { data } = await getJSON("/api/youtube/state", { timeout: 6000 });
        const t = data && data.musica && data.musica.id === id ? trackFromLib(data.musica) : null;
        if (t && t.title) {
          fa.meta = t;
          showFileNp();
          pushYoutubeState();
          break;
        }
      }
    } catch (e) { /* o título é só enfeite: segue com “Música” */ }
    fa.resolving = false;
  }

  // ---- "Tocando agora": YouTube x arquivo ----
  function setNpKind(kind) {
    if (npKind === kind) return;
    npKind = kind;
    const file = kind === "file";
    tileNpYt.classList.toggle("is-file", file);
    ytNpHeadIcon.setAttribute("href", file ? "#i-music" : "#i-video");
    ytNpPh.setAttribute("href", file ? "#i-music" : "#i-video");
    if (!file) {
      youtubeNpArtist.hidden = true;
      setNpCover(null);
    }
    btnYoutubePrev.setAttribute("aria-label", file ? "Voltar ao início da música" : "Item anterior da playlist");
    btnYoutubeNext.setAttribute("aria-label", file ? "Próxima da fila" : "Próximo da fila ou da playlist");
  }

  function setNpCover(url) {
    if ((url || "") === (ytNpImg.dataset.src || "")) return;
    ytNpImg.dataset.src = url || "";
    ytNpImg.classList.remove("is-loaded");
    if (!url) {
      ytNpImg.hidden = true;
      ytNpImg.removeAttribute("src");
      return;
    }
    ytNpImg.hidden = false;
    ytNpImg.src = url;
  }
  ytNpImg.addEventListener("load", () => ytNpImg.classList.add("is-loaded"));
  ytNpImg.addEventListener("error", () => { ytNpImg.hidden = true; ytNpImg.classList.remove("is-loaded"); });

  /** where: "player" (esta aba toca) | "tocador" (visto de um controle remoto). */
  function applyFileNp(t, playing, where) {
    setNpKind("file");
    const title = t.title || "Música";
    setText(youtubeNowPlaying, title);
    const sub = [t.artista, t.album].filter(Boolean).join(" · ");
    setText(youtubeNpArtist, sub);
    youtubeNpArtist.hidden = !sub;
    setNpCover(coverUrl(t));
    youtubeNpCard.classList.remove("is-idle");
    setText(youtubeNpState, where === "player" ? "Minhas músicas · tocando nesta aba" : "Minhas músicas · no Tocador da loja");
    ytPlayUI.set(playing);
    setText(ytqNowTitle, title);
    setThumbArt(ytqNowThumb, { file: t.id, capa: t.tem_capa });
    setCurrentMusic(t.id, playing);
  }

  function showFileNp() {
    if (fa.meta) applyFileNp(fa.meta, filePlaying(), "player");
  }

  /** Texto pequeno do "Tocando agora" quando nada toca: segue a fonte escolhida. */
  const idleEyebrow = () => (sourceGroup.value === "musicas" ? "Minhas músicas" : "YouTube");

  /** "90", "90s", "1m30s", "1h2m3s" -> segundos (0..86400) ou null. */
  function parseYtTime(text) {
    const t = String(text || "").trim().toLowerCase();
    const m = /^(?:(\d{1,5})h)?(?:(\d{1,5})m)?(?:(\d{1,6})s?)?$/.exec(t);
    if (!t || !m || (!m[1] && !m[2] && !m[3])) return null;
    const total = (Number(m[1]) || 0) * 3600 + (Number(m[2]) || 0) * 60 + (Number(m[3]) || 0);
    return total >= 0 && total <= 86400 ? total : null;
  }

  /**
   * Interpreta um link do YouTube (mesmo contrato do servidor).
   * Devolve {video_id, list_id, index (0-based), start, mix} ou {error: "mensagem"}.
   * Mix/rádio automático (list=RD… ou start_radio) é ignorado: toca só o vídeo.
   */
  function parseYouTubeUrl(raw) {
    if (typeof raw !== "string") return { error: "Cole o link de um vídeo ou playlist do YouTube." };
    const text = raw.trim();
    if (!text) return { error: "Cole o link de um vídeo ou playlist do YouTube." };
    const bad = { error: "Link inválido. Cole o endereço completo (https://…) de um vídeo ou playlist do YouTube." };
    if (text.length > 300 || /[\u0000- \u007f]/.test(text)) return bad;
    let u;
    try { u = new URL(text); } catch (e) { return bad; }
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || !YT_HOSTS.includes(host) || u.username || u.password || (u.port && u.port !== "443")) {
      return { error: "Somente links https do YouTube são aceitos." };
    }
    // vazio (v=, list=) conta como ausente, igual ao servidor
    const q = (name) => { const v = u.searchParams.get(name); return v === "" ? null : v; };
    const seg = u.pathname.split("/").filter(Boolean);
    let rawVideo = null;
    if (host === "youtu.be") rawVideo = seg[0] || null;
    else if (["shorts", "live", "embed"].includes(seg[0])) rawVideo = seg[1] || null;
    else if (seg[0] === "watch") rawVideo = q("v");
    let videoId = null;
    if (rawVideo !== null) {
      if (!YT_VIDEO_RE.test(rawVideo)) return { error: "Link do YouTube inválido: não encontrei o vídeo." };
      videoId = rawVideo;
    }
    const rawList = q("list");
    const mix = u.searchParams.has("start_radio") || (rawList || "").toUpperCase().startsWith("RD");
    let listId = null;
    if (rawList !== null && !mix) {
      if (YT_LIST_RE.test(rawList)) listId = rawList;
      else if (!videoId) return { error: "Link do YouTube inválido: lista não reconhecida." };
    }
    if (!videoId && !listId) {
      return {
        error: mix
          ? "Esse link é um Mix automático do YouTube; abra uma música dele e copie o link dela."
          : "Link do YouTube inválido: não encontrei vídeo nem playlist.",
      };
    }
    let index = null;
    const rawIdx = q("index");
    if (listId && rawIdx && /^\d{1,4}$/.test(rawIdx)) {
      const n = Number(rawIdx) - 1;
      if (n >= 0 && n < YT_PLAYLIST_MAX) index = n;
    }
    let hashT = null;
    if (u.hash.includes("=")) hashT = new URLSearchParams(u.hash.slice(1)).get("t");
    const start = parseYtTime(q("t") || q("start") || hashT);
    return { video_id: videoId, list_id: listId, index, start, mix };
  }

  /** Valida os parâmetros de "load" vindos do servidor; null se não servirem. */
  function sanitizeYtLoad(p) {
    if (!p || typeof p !== "object") return null;
    const video = typeof p.video_id === "string" && YT_VIDEO_RE.test(p.video_id) ? p.video_id : null;
    const list = typeof p.list_id === "string" && YT_LIST_RE.test(p.list_id) && !/^RD/i.test(p.list_id) ? p.list_id : null;
    if (!video && !list) return null;
    const index = Number.isInteger(p.index) && p.index >= 0 && p.index < YT_PLAYLIST_MAX ? p.index : null;
    const start = Number.isInteger(p.start) && p.start >= 0 && p.start <= 86400 ? p.start : null;
    return { video_id: video, list_id: list, index: list ? index : null, start };
  }

  function applyYoutubeNp(title, playing) {
    const idle = !title || title === IDLE_YT;
    setNpKind("youtube");
    setCurrentMusic(null, false);
    setText(youtubeNowPlaying, idle ? "Nada tocando" : title);
    setText(ytqNowTitle, idle ? "Nada tocando" : title);
    if (idle) setYtThumb(ytqNowThumb, null);
    youtubeNpCard.classList.toggle("is-idle", idle);
    ytPlayUI.set(playing && !idle);
  }

  // ---- Tile "Fila": miniaturas, lista da fila e próximas da playlist ----
  const ytqList = $("yt-q-list");
  const ytqEmpty = $("yt-q-empty");
  const ytqCount = $("yt-q-count");
  const ytqClear = $("btn-yt-queue-clear");
  const ytqNowThumb = $("yt-q-now-thumb");
  const ytqNowTitle = $("yt-q-now-title");
  const ytPlSection = $("yt-pl-section");
  const ytPlList = $("yt-pl-list");
  const btnYoutubeQueueAdd = $("btn-youtube-queue-add");
  let ytqItems = []; // fila como está na tela (base das atualizações otimistas)
  let ytqSig = "";
  let ytPlSig = "";
  let ytqHold = { version: 0, until: 0 }; // ignora polls antigos logo depois de uma ação nossa

  /**
   * Miniatura de um item: YouTube ({yt: videoId}, só i.ytimg.com pela CSP) ou arquivo
   * ({file: id, capa: bool}, capa embutida servida pelo próprio Proclamare). Os ids já vêm validados.
   */
  function setThumbArt(box, art) {
    const isFile = !!(art && art.file);
    const key = !art ? "" : isFile ? "f:" + art.file + (art.capa ? "+" : "") : "y:" + art.yt;
    if ((box.dataset.art || "") === key) return;
    box.dataset.art = key;
    box.classList.toggle("is-file", isFile);
    const use = box.querySelector("use");
    if (use) use.setAttribute("href", isFile ? "#i-music" : box.dataset.icon || "#i-video");
    const old = box.querySelector("img");
    if (old) old.remove();
    let src = null;
    let size = [64, 36];
    if (art && !isFile && YT_VIDEO_RE.test(art.yt)) {
      src = "https://i.ytimg.com/vi/" + art.yt + "/mqdefault.jpg";
    } else if (isFile && art.capa && MUSIC_ID_RE.test(art.file)) {
      src = "/api/musicas/" + art.file + "/capa";
      size = [44, 44];
    }
    if (!src) return;
    const img = document.createElement("img");
    img.alt = "";
    img.width = size[0];
    img.height = size[1];
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("load", () => img.classList.add("is-loaded"));
    img.addEventListener("error", () => img.remove());
    img.src = src;
    box.appendChild(img);
  }

  function setYtThumb(box, videoId) {
    const id = typeof videoId === "string" && YT_VIDEO_RE.test(videoId) ? videoId : "";
    setThumbArt(box, id ? { yt: id } : null);
  }

  function makeYtThumb(iconName) {
    const box = document.createElement("span");
    box.className = "thumb thumb--yt";
    box.dataset.icon = "#i-" + iconName;
    box.appendChild(makeIcon(iconName));
    return box;
  }

  function ytItemTitle(item) {
    if (item.title) return item.title;
    if (item.kind === "arquivo") return "Música";
    return item.kind === "playlist" && !item.video_id ? "Playlist do YouTube" : "Vídeo do YouTube";
  }

  function ytItemSub(item, pos) {
    const parts = [];
    if (pos === 0) parts.push("Toca em seguida");
    if (item.kind === "arquivo") {
      if (item.artista) parts.push(item.artista);
      if (isNum(item.duracao_s)) parts.push(fmtDur(item.duracao_s));
      return parts.join(" · ");
    }
    if (item.kind === "playlist") parts.push("Playlist");
    if (isNum(item.start) && item.start > 0) parts.push("começa em " + formatTime(item.start * 1000));
    return parts.join(" · ");
  }

  function makeActBtn(act, icon) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn--icon";
    b.dataset.act = act;
    b.appendChild(makeIcon(icon));
    return b;
  }

  function makeQueueItem(item) {
    const li = document.createElement("li");
    li.className = "ytq__item is-new";
    li.dataset.id = String(item.id);
    li.addEventListener("animationend", () => li.classList.remove("is-new"), { once: true });
    const row = document.createElement("div");
    row.className = "ytq__row";
    const thumb = makeYtThumb(item.kind === "arquivo" ? "music" : item.video_id ? "video" : "list");
    const text = document.createElement("span");
    text.className = "ytq__text";
    const title = document.createElement("span");
    title.className = "ytq__title";
    const sub = document.createElement("span");
    sub.className = "ytq__sub";
    text.append(title, sub);
    const acts = document.createElement("div");
    acts.className = "ytq__acts";
    const btns = {
      play: makeActBtn("play", "play"),
      up: makeActBtn("up", "up"),
      down: makeActBtn("down", "down"),
      remove: makeActBtn("remove", "close"),
    };
    acts.append(btns.play, btns.up, btns.down, btns.remove);
    row.append(thumb, text, acts);
    li.appendChild(row);
    li._ytq = { thumb, title, sub, btns };
    return li;
  }

  function updateQueueItem(li, item, pos, total) {
    const r = li._ytq;
    const title = ytItemTitle(item);
    if (item.kind === "arquivo") setThumbArt(r.thumb, { file: item.music_id, capa: item.tem_capa });
    else setYtThumb(r.thumb, item.video_id);
    setText(r.title, title);
    setText(r.sub, ytItemSub(item, pos));
    r.sub.hidden = !r.sub.textContent;
    const labels = { play: "Tocar agora", up: "Subir na fila", down: "Descer na fila", remove: "Remover da fila" };
    for (const act of Object.keys(labels)) {
      const b = r.btns[act];
      const label = labels[act] + ": " + title;
      if (b.getAttribute("aria-label") !== label) b.setAttribute("aria-label", label);
    }
    // aria-disabled (e não disabled) mantém o foco no botão ao chegar no topo/fim
    r.btns.up.setAttribute("aria-disabled", pos === 0 ? "true" : "false");
    r.btns.down.setAttribute("aria-disabled", pos === total - 1 ? "true" : "false");
  }

  /**
   * Atualiza uma <ul> por chave (sem recriar o que não mudou).
   * Itens removidos saem com animação curta; o foco é preservado.
   */
  function reconcileList(ul, items, keyOf, create, update) {
    const active = document.activeElement;
    const focusKey = active && ul.contains(active) && active.closest("li") ? active.closest("li").dataset.key : null;
    const focusAct = active && active.dataset ? active.dataset.act || (active.classList.contains("ytq__pl") ? "pl" : null) : null;

    const existing = new Map();
    for (const li of ul.children) if (!li.classList.contains("is-leaving")) existing.set(li.dataset.key, li);
    const wanted = [];
    const seen = new Set();
    items.forEach((item, i) => {
      let key = keyOf(item);
      while (seen.has(key)) key += "+";
      seen.add(key);
      let li = existing.get(key);
      if (!li) { li = create(item); li.dataset.key = key; }
      update(li, item, i, items.length);
      wanted.push(li);
    });
    // sai o que não está mais na lista
    for (const [key, li] of existing) {
      if (seen.has(key)) continue;
      li.inert = true;
      li.classList.add("is-leaving");
      setTimeout(() => li.remove(), prefersReducedMotion() ? 0 : 180);
    }
    // ordena sem mexer no que já está no lugar
    const nextLive = (el) => { while (el && el.classList.contains("is-leaving")) el = el.nextElementSibling; return el; };
    let ref = nextLive(ul.firstElementChild);
    for (const li of wanted) {
      if (li === ref) ref = nextLive(ref.nextElementSibling);
      else ul.insertBefore(li, ref);
    }
    if (focusKey !== null && (!document.activeElement || document.activeElement === document.body)) {
      const li = wanted.find((l) => l.dataset.key === focusKey);
      const target = li && (focusAct === "pl" ? li.querySelector(".ytq__pl") : li.querySelector('[data-act="' + focusAct + '"]'));
      if (target) target.focus({ preventScroll: true });
    }
  }

  function renderQueue(items) {
    const sig = items.map((i) => i.id + "|" + (i.title || "") + "|" + (i.artista || "")).join("\n");
    if (sig === ytqSig) return;
    ytqSig = sig;
    ytqItems = items;
    reconcileList(ytqList, items, (i) => String(i.id), makeQueueItem, updateQueueItem);
    ytqEmpty.hidden = items.length > 0;
    ytqCount.hidden = items.length === 0;
    setText(ytqCount, String(items.length));
    ytqClear.hidden = items.length === 0;
    if (!items.length) resetClearConfirm();
  }

  function makePlItem(entry) {
    const li = document.createElement("li");
    li.className = "ytq__pl-item";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ytq__pl";
    const thumb = makeYtThumb("video");
    const text = document.createElement("span");
    text.className = "ytq__text";
    const title = document.createElement("span");
    title.className = "ytq__title";
    text.appendChild(title);
    btn.append(thumb, text, makeIcon("play"));
    li.appendChild(btn);
    li._ytq = { btn, thumb, title };
    return li;
  }

  function updatePlItem(li, entry) {
    const r = li._ytq;
    const title = entry.title || "Vídeo do YouTube";
    setYtThumb(r.thumb, entry.video_id);
    setText(r.title, title);
    r.btn.dataset.index = String(entry.index);
    const label = "Tocar agora: " + title;
    if (r.btn.getAttribute("aria-label") !== label) r.btn.setAttribute("aria-label", label);
  }

  function renderPlaylist(pl) {
    let entries = [];
    if (pl && typeof pl === "object" && Number.isInteger(pl.index) && Array.isArray(pl.items)) {
      pl.items.slice(0, 15).forEach((it, i) => {
        if (!it || typeof it.video_id !== "string" || !YT_VIDEO_RE.test(it.video_id)) return;
        entries.push({
          video_id: it.video_id,
          title: typeof it.title === "string" && it.title ? it.title.slice(0, 200) : null,
          index: pl.index + 1 + i,
        });
      });
    }
    const sig = entries.map((e) => e.index + "|" + e.video_id + "|" + (e.title || "")).join("\n");
    if (sig === ytPlSig) return;
    ytPlSig = sig;
    ytPlSection.hidden = entries.length === 0;
    reconcileList(ytPlList, entries, (e) => e.video_id, makePlItem, updatePlItem);
  }

  /** Normaliza a fila vinda do servidor (nunca confia no formato). */
  function normalizeQueue(list) {
    const out = [];
    if (!Array.isArray(list)) return out;
    for (const it of list.slice(0, YT_QUEUE_MAX)) {
      if (!it || !Number.isInteger(it.id)) continue;
      if (it.kind === "arquivo") { // música da pasta: só o id opaco e os textos do metadado
        const t = trackFromQueue(it);
        if (!t) continue;
        out.push({
          id: it.id, kind: "arquivo", music_id: t.id, video_id: null, list_id: null, start: null,
          title: t.title, artista: t.artista, duracao_s: t.duracao_s, tem_capa: t.tem_capa,
        });
        continue;
      }
      const video = typeof it.video_id === "string" && YT_VIDEO_RE.test(it.video_id) ? it.video_id : null;
      const listId = typeof it.list_id === "string" && YT_LIST_RE.test(it.list_id) ? it.list_id : null;
      if (!video && !listId) continue;
      out.push({
        id: it.id,
        kind: listId ? "playlist" : "video",
        video_id: video,
        list_id: listId,
        start: Number.isInteger(it.start) && it.start >= 0 ? it.start : null,
        title: typeof it.title === "string" && it.title ? it.title.slice(0, 200) : null,
      });
    }
    return out;
  }

  // ---- Fila: ações (servidor é a fonte da verdade) ----
  const ytqLive = $("yt-q-live");
  /** Anuncia a mudança da fila a leitores de tela. */
  function announceQueue(msg) {
    const n = ytqItems.length;
    setText(ytqLive, msg + " " + (n === 0 ? "Fila vazia." : n === 1 ? "1 item." : n + " itens."));
  }

  async function ytQueueOp(body) {
    try {
      const { ok, data } = await postJSON("/api/youtube/queue", body, { timeout: 8000 });
      if (ok && data.ok) {
        if (Number.isInteger(data.queue_version)) ytqHold = { version: data.queue_version, until: Date.now() + 3000 };
        return data;
      }
      toast(typeof data.error === "string" && data.error ? data.error : "A fila não aceitou o pedido.",
        data.codigo === "teste_tocando" ? "info" : "error");
    } catch (e) {
      toast("Sem resposta do servidor.", "error");
    }
    scheduler.kick("yt-state"); // algo mudou por fora: reconcilia
    return null;
  }

  async function doYoutubeQueueAdd() {
    if (btnYoutubeQueueAdd.getAttribute("aria-disabled") === "true") return;
    const raw = youtubeLink.value.trim();
    const p = parseYouTubeUrl(raw);
    if (p.error) {
      toast(p.error, raw ? "error" : "warn");
      youtubeLink.focus();
      return;
    }
    btnYoutubeQueueAdd.setAttribute("aria-disabled", "true");
    const data = await ytQueueOp({ op: "add", url: raw });
    btnYoutubeQueueAdd.setAttribute("aria-disabled", "false");
    if (!data) return;
    youtubeLink.value = "";
    announceQueue("Item adicionado à fila.");
    toast(p.mix ? "Adicionado à fila (link de Mix: só a música do link)." : "Adicionado à fila", "success", { duration: 3000 });
    const added = normalizeQueue([data.item])[0];
    if (added && !ytqItems.some((i) => i.id === added.id)) renderQueue(ytqItems.concat(added));
    scheduler.kick("yt-state");
  }

  async function ytQueuePlayNow(id) {
    const data = await ytQueueOp({ op: "play_now", item_id: id });
    if (!data) return;
    renderQueue(ytqItems.filter((i) => i.id !== id));
    announceQueue("Tocando o item agora.");
    scheduler.kick("yt-state");
  }

  ytqList.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button[data-act]") : null;
    if (!btn || btn.getAttribute("aria-disabled") === "true") return;
    const li = btn.closest(".ytq__item");
    if (!li) return;
    const id = Number(li.dataset.id);
    const pos = ytqItems.findIndex((i) => i.id === id);
    if (pos < 0) return;
    const act = btn.dataset.act;
    if (act === "play") {
      ytQueuePlayNow(id);
    } else if (act === "remove") {
      renderQueue(ytqItems.filter((i) => i.id !== id)); // otimista; o servidor confirma
      announceQueue("Item removido da fila.");
      ytQueueOp({ op: "remove", item_id: id }).then(() => scheduler.kick("yt-state"));
    } else if (act === "up" || act === "down") {
      const to = act === "up" ? pos - 1 : pos + 1;
      if (to < 0 || to >= ytqItems.length) return;
      const next = ytqItems.slice();
      next.splice(to, 0, next.splice(pos, 1)[0]);
      renderQueue(next);
      announceQueue("Item movido para a posição " + (to + 1) + ".");
      ytQueueOp({ op: "move", item_id: id, to }).then(() => scheduler.kick("yt-state"));
    }
  });

  // "Limpar fila" com confirmação leve: 1º toque pede confirmação, 2º limpa
  let ytqClearTimer = 0;
  function resetClearConfirm() {
    clearTimeout(ytqClearTimer);
    ytqClear.classList.remove("is-confirm");
    setText(ytqClear, "Limpar fila");
  }
  ytqClear.addEventListener("click", async () => {
    if (!ytqClear.classList.contains("is-confirm")) {
      ytqClear.classList.add("is-confirm");
      setText(ytqClear, "Toque de novo para limpar");
      clearTimeout(ytqClearTimer);
      ytqClearTimer = setTimeout(resetClearConfirm, 4000);
      return;
    }
    resetClearConfirm();
    renderQueue([]);
    announceQueue("Fila limpa.");
    await ytQueueOp({ op: "clear" });
    scheduler.kick("yt-state");
  });

  ytPlList.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button.ytq__pl") : null;
    if (!btn) return;
    const index = Number(btn.dataset.index);
    if (!Number.isInteger(index) || index < 0 || index >= YT_PLAYLIST_MAX) return;
    if (ytMode === "player") ytPlayIndex(index);
    else youtubeEnqueue("play_index", { index }).then(() => setTimeout(() => scheduler.kick("yt-state"), 1500));
  });

  btnYoutubeQueueAdd.addEventListener("click", doYoutubeQueueAdd);

  function setYoutubeLamp(state) {
    // state: alive | none | offline | unknown
    // "nenhum tocador aberto" é informativo (neutro); só a perda de conexão vira alerta
    setLamp(lampYoutubeBulb, state === "alive" ? "on" : state === "offline" ? "alert" : "off");
    setText(
      lampYoutubeLabel,
      { alive: "Tocador ativo", none: "Nenhum aberto", offline: "Sem conexão", unknown: "Verificando…" }[state]
    );
  }

  // ---- Modo controle: estado vindo do servidor ----
  async function pollYoutubeState() {
    try {
      const { data } = await getJSON("/api/youtube/state", { timeout: 6000 });
      ytAlive = !!data.player_alive;
      setYoutubeLamp(ytAlive ? "alive" : "none");
      if (ytMode !== "player") {
        if (ytAlive && data.source === "arquivo" && typeof data.music_id === "string" && MUSIC_ID_RE.test(data.music_id)) {
          // tocando um arquivo: título, artista e capa vêm de "musica" (visão pública calculada pelo servidor)
          const t = trackFromLib(data.musica) || trackCache.get(data.music_id) || makeTrack(data.music_id, null, null, null, null, false);
          applyFileNp(t, !!data.is_playing, "tocador");
        } else {
          const title = typeof data.now_playing === "string" ? data.now_playing : "";
          applyYoutubeNp(title, !!data.is_playing);
          if (title && title !== IDLE_YT) setYtThumb(ytqNowThumb, data.video_id);
          setText(youtubeNpState, ytAlive ? "No tocador" : idleEyebrow());
        }
        youtubeVol.set(data.volume);
        tlIngest(data);
      }
      libUpdateBanner();
      // Fila e próximas da playlist (iguais para todos os aparelhos). Um poll
      // que começou antes de uma ação nossa pode trazer a fila antiga: ignora.
      const stale = Number.isInteger(data.queue_version) && Date.now() < ytqHold.until && data.queue_version < ytqHold.version;
      if (!stale) renderQueue(normalizeQueue(data.queue));
      renderPlaylist(data.playlist);
    } catch (e) {
      ytAlive = null;
      setYoutubeLamp("offline");
    }
  }

  async function youtubeEnqueue(action, params, quiet) {
    try {
      const { ok, data } = await postJSON("/api/youtube/command", { action, params: params || {} });
      if (ok && data.ok) {
        if (!quiet && ytAlive === false) {
          toast("Nenhum tocador está aberto agora — o comando pode não ser executado.", "warn");
        }
        return true;
      }
      toast(typeof data.error === "string" && data.error ? data.error : "Comando não aceito pelo servidor.",
        data.codigo === "teste_tocando" ? "info" : "error"); // v2.8.10: música bloqueada durante o teste das caixas
    } catch (e) {
      toast("Sem resposta do servidor.", "error");
    }
    return false;
  }

  // ---- Volume ----
  const youtubeVol = bindVolume(youtubeVolume, youtubeVolumeOut, (value, final) => {
    if (ytMode === "player") {
      ytUserVolume = value;
      if (!ytDucking) applyVolumes();
      if (final) pushYoutubeState();
    } else {
      youtubeEnqueue("volume", { value }, true);
    }
  }, $("youtube-volume-aviso"));

  // ---- Modo tocador: YT.Player ----
  window.onYouTubeIframeAPIReady = function () {
    if (ytMode === "player") ensureYoutubePlayer();
  };

  function ensureYoutubePlayer() {
    if (ytPlayer || ytCreating) return;
    if (!(window.YT && window.YT.Player)) {
      // Carrega a API do YouTube só quando é necessária (modo tocador); evita script/cookies de terceiros nos demais PCs.
      // Quando terminar, window.onYouTubeIframeAPIReady cria o player.
      if (!document.getElementById("yt-api")) {
        const s = document.createElement("script");
        s.id = "yt-api";
        s.src = "https://www.youtube.com/iframe_api";
        s.async = true;
        document.head.appendChild(s);
      }
      return;
    }
    ytCreating = true;
    ytPlayer = new window.YT.Player("yt-player", {
      width: "100%",
      height: "100%",
      playerVars: { autoplay: 0, playsinline: 1, rel: 0, origin: window.location.origin },
      events: {
        onReady: () => {
          ytReady = true;
          ytCreating = false;
          applyVolumes();
          youtubeVol.force(ytUserVolume);
          if (ytPendingLoad) { const w = ytPendingLoad; ytPendingLoad = null; loadYoutube(w.p, w.internal); }
          pushYoutubeState();
        },
        onStateChange: (e) => {
          if (ytMode !== "player") return;
          if (fa.id) { pushYoutubeState(); return; } // um arquivo está em cena: o YouTube não manda no botão nem na fila
          const st = e.data;
          ytPlayUI.set(st === YT_PLAYING);
          if (st === YT_PLAYING) ytOnPlaying();
          else if (st === -1 || st === 3) ytCheckNaturalAdvance();
          else if (st === YT_ENDED) ytAdvance("ended");
          pushYoutubeState();
        },
        onError: (e) => {
          if (fa.id) return; // erro atrasado de um vídeo que já foi trocado por um arquivo
          const msgs = {
            2: "Link de vídeo inválido.",
            5: "O player do YouTube encontrou um erro. Tente outro vídeo.",
            100: "Vídeo indisponível ou privado.",
            101: "O dono do vídeo não permite reprodução incorporada.",
            150: "O dono do vídeo não permite reprodução incorporada.",
          };
          toast(msgs[e.data] || "Não foi possível reproduzir esse vídeo.", "error");
          // erro já tratado aqui: o watchdog de playlist não precisa avisar de novo
          clearTimeout(ytPlWatchdog); ytLoadSeq++;
          // item com problema não pode travar a fila: segue para o próximo
          ytAdvance("error");
        },
        onAutoplayBlocked: () => avisarAutoplay(),
      },
    });
  }

  function destroyYoutubePlayer() {
    if (ytPlayer) {
      try { ytPlayer.destroy(); } catch (e) { /* ignora */ }
    }
    ytPlayer = null;
    ytReady = false;
    ytCreating = false;
    ytDucking = false;
    clearTimeout(ytDuckTimer);
    ytCurList = null; ytLastIdx = null; ytWantVideo = null; ytResume = null; ytAdvancing = false; ytAdvancePending = false; ytWantTries = 0;
    ytLastVid = null; ytLastPlIdx = null;
    clearTimeout(ytPlWatchdog); ytLoadSeq++;
    // destroy() remove o <div id="yt-player">: recria o ponto de montagem
    if (!document.getElementById("yt-player")) {
      const holder = document.createElement("div");
      holder.id = "yt-player";
      ytScreen.appendChild(holder);
    }
  }

  // ---- Leitura segura do player (a API lança erro/undefined durante trocas) ----
  function ytPlaylistIds() {
    try {
      const a = ytPlayer.getPlaylist();
      return Array.isArray(a) ? a.filter((x) => typeof x === "string" && YT_VIDEO_RE.test(x)).slice(0, YT_PLAYLIST_MAX) : [];
    } catch (e) { return []; }
  }

  function ytCurrentVideoId() {
    try {
      const v = ytPlayer.getVideoData();
      return v && typeof v.video_id === "string" && YT_VIDEO_RE.test(v.video_id) ? v.video_id : null;
    } catch (e) { return null; }
  }

  /** Índice atual na playlist: pelo id (confiável); getPlaylistIndex só se estiver no intervalo. */
  function ytCurrentIndex(ids, vid) {
    if (!ids.length) return null;
    if (vid) { const i = ids.indexOf(vid); if (i >= 0) return i; }
    try {
      const i = ytPlayer.getPlaylistIndex();
      if (Number.isInteger(i) && i >= 0 && i < ids.length) return i;
    } catch (e) { /* sem playlist */ }
    return null;
  }

  /**
   * Toca um vídeo e/ou playlist (params já validados).
   * `internal` = decisão da fila/retomada (não cancela a playlist guardada).
   */
  function loadYoutube(p, internal) {
    stopFile(); // um vídeo vai tocar: o <audio> sai de cena
    if (!ytPlayer || !ytReady) { ytPendingLoad = { p, internal: !!internal }; return; }
    ytNavAt = Date.now();
    if (!internal) ytResume = null; // o usuário assumiu o controle
    ytLastIdx = null;
    ytWantVideo = null;
    ytCurList = p.list_id || null;
    const startSeconds = p.start || 0;
    const seq = ++ytLoadSeq;
    clearTimeout(ytPlWatchdog);
    if (p.list_id) {
      ytWantVideo = p.video_id || null; // ao começar, pula para o v= do link
      ytPlayer.loadPlaylist({ listType: "playlist", list: p.list_id, index: p.index || 0, startSeconds });
      // Playlist privada/não incorporável não dispara onError: o player fica parado em silêncio.
      // Se depois de alguns segundos ela continuar vazia, avisa e (se veio da fila) segue em frente.
      let retried = false;
      const check = () => {
        if (seq !== ytLoadSeq || !ytPlayer || !ytReady || ytPlaylistIds().length > 0) return;
        let st = -1;
        try { st = ytPlayer.getPlayerState(); } catch (e) { /* sem estado */ }
        if (st === 3 && !retried) { retried = true; ytPlWatchdog = setTimeout(check, 5000); return; } // ainda carregando
        toast("Não foi possível carregar essa playlist (pode ser privada ou não permitir tocar fora do YouTube).", "error");
        if (internal) ytAdvance("error");
      };
      ytPlWatchdog = setTimeout(check, YT_PL_WATCHDOG_MS);
    } else {
      ytPlayer.loadVideoById({ videoId: p.video_id, startSeconds });
    }
  }

  /**
   * PLAYING: (1) detecta avanço natural ANTES de gravar o índice (a fila passa na frente);
   * (2) se o link tinha v= dentro da playlist, vai até ele (uma vez, só com dados prontos).
   */
  async function ytOnPlaying() {
    if (await ytCheckNaturalAdvance()) return;
    if (!ytPlayer) return;
    const ids = ytPlaylistIds();
    const vid = ytCurrentVideoId();
    if (ytWantVideo) {
      // dados ainda não prontos (playlist vazia / vídeo desconhecido): espera o próximo PLAYING
      if (ids.length === 0 || vid === null) {
        if (++ytWantTries > 5) { ytWantVideo = null; ytWantTries = 0; }
        return;
      }
      const want = ytWantVideo;
      ytWantVideo = null;
      ytWantTries = 0;
      if (vid !== want) {
        const i = ids.indexOf(want);
        if (i >= 0) {
          ytNavAt = Date.now();
          ytLastIdx = i;
          ytPlayer.playVideoAt(i);
          return;
        }
        toast("Esse vídeo não está disponível na playlist; tocando a partir do início dela.", "warn");
      }
    }
    ytLastIdx = ytCurrentIndex(ids, vid);
  }

  // v2.8 (P3): o servidor limita o "pop" (120 por minuto). Um 429 NÃO é fila vazia: o Tocador espera e tenta de
  // novo (essa rota não manda Retry-After: 5 s), senão a música pararia numa lista com vários vídeos
  // indisponíveis seguidos (cada um gasta um "pop").
  const POP_ESPERA_PADRAO_S = 5;
  const POP_TENTATIVAS_MAX = 24; // ~2 min no pior caso; o limite do servidor é por minuto

  /**
   * Pop na fila do servidor. Devolve {yt: params de load} ou {file: faixa} do primeiro item; null = fila vazia ou
   * sem resposta; {adiado: true} = enquanto esperava o limite, outra música começou (ou o Tocador saiu): quem
   * chamou não mexe em nada.
   */
  async function ytQueuePop() {
    const seq = ytLoadSeq; // playFile/loadYoutube/destroy sobem o contador
    for (let tentativa = 0; ; tentativa++) {
      let r = null;
      try {
        r = await postJSON("/api/youtube/queue", { op: "pop" }, { timeout: 6000 });
      } catch (e) {
        return null; // sem resposta: segue sem fila
      }
      if (r.status === 429 && tentativa < POP_TENTATIVAS_MAX) {
        await sleep(clamp(r.retryAfter || POP_ESPERA_PADRAO_S, 1, 60) * 1000);
        if (seq !== ytLoadSeq || ytMode !== "player" || shuttingDown) return { adiado: true };
        continue;
      }
      const data = r.data;
      if (r.ok && data.ok && data.item) {
        scheduler.kick("yt-state");
        const it = data.item;
        const p = it.kind === "arquivo" ? null : sanitizeYtLoad(it);
        const file = it.kind === "arquivo" ? trackFromQueue(it) : null;
        if (!p && !file) {
          console.warn("Item da fila com dados inválidos foi descartado.");
          toast("Um item da fila estava inválido e foi pulado.", "warn");
          return null;
        }
        return file ? { file } : { yt: p };
      }
      return null;
    }
  }

  /**
   * Avanço NATURAL da playlist (a API não manda ENDED entre itens): o índice sobe 1 sem
   * o app ter mexido no player nos últimos segundos. Se há fila, ela passa na frente e a
   * playlist é guardada para retomar quando a fila esvaziar.
   */
  async function ytCheckNaturalAdvance() {
    if (!ytPlayer || !ytCurList || ytLastIdx === null || Date.now() - ytNavAt < YT_NAV_GRACE_MS) return false;
    const ids = ytPlaylistIds();
    const idx = ytCurrentIndex(ids, ytCurrentVideoId());
    if (idx === null || idx !== ytLastIdx + 1) return false;
    ytLastIdx = idx;
    if (ytResume || ytAdvancing) return false; // já está tocando algo da fila: deixa a playlist da fila seguir
    ytAdvancing = true;
    let interrupted = false;
    // com fila visível, pausa já para o próximo da playlist não tocar durante o pop
    const paused = ytqItems.length > 0;
    if (paused) { try { ytPlayer.pauseVideo(); } catch (e) { /* ignora */ } }
    try {
      const list = ytCurList;
      const d = await ytQueuePop();
      if (d && d.adiado) {
        interrupted = true; // outra música assumiu durante a espera do limite: a playlist não volta a tocar aqui
      } else if (d) {
        ytResume = { list, index: idx };
        startQueued(d);
        interrupted = true;
      } else if (paused && ytPlayer) {
        try { ytPlayer.playVideo(); } catch (e) { /* ignora */ }
      }
    } finally { ytAdvancing = false; }
    return interrupted;
  }

  /**
   * O item atual terminou ("ended"), deu erro ("error") ou o usuário pediu o próximo ("next").
   * Ordem: próximo da fila -> retomar playlist guardada -> próximo da playlist -> parar.
   */
  async function ytAdvance(reason) {
    if (!ytPlayer || !ytReady) return;
    if (ytAdvancing) {
      if (reason === "next") ytAdvancePending = true; // clique durante um pop: refaz depois
      return;
    }
    ytAdvancing = true;
    try {
      const ids = ytPlaylistIds();
      const idx = ytCurList ? ytCurrentIndex(ids, ytCurrentVideoId()) : null;
      const hasNext = idx !== null && idx + 1 < ids.length;
      const d = await ytQueuePop();
      if (d && d.adiado) return; // outra música assumiu durante a espera do limite do servidor
      if (d) {
        if (!ytResume && ytCurList && hasNext) ytResume = { list: ytCurList, index: idx + 1 };
        startQueued(d);
      } else if (ytResume) {
        const r = ytResume;
        ytResume = null;
        loadYoutube({ video_id: null, list_id: r.list, index: r.index, start: null }, true);
      } else if (hasNext && reason === "next") {
        ytNavAt = Date.now();
        ytPlayer.nextVideo();
      } else if (hasNext && reason === "error") {
        // o player às vezes já pula sozinho o item com erro: só avança se continuar no mesmo
        setTimeout(() => {
          if (!ytPlayer || !ytReady) return;
          const cur = ytCurrentIndex(ytPlaylistIds(), ytCurrentVideoId());
          if (cur === idx) { ytNavAt = Date.now(); ytPlayer.nextVideo(); }
        }, 1500);
      }
    } finally {
      ytAdvancing = false;
      if (ytAdvancePending) { ytAdvancePending = false; ytAdvance("next"); }
    }
  }

  function ytPlayIndex(index) {
    if (!ytPlayer || !ytReady) { playerUnavailable(); return; }
    if (index >= ytPlaylistIds().length) return;
    stopFile(); // escolheu um item da playlist: o arquivo que estiver em cena sai
    ytNavAt = Date.now();
    ytPlayer.playVideoAt(index);
  }

  /** Executa um comando vindo do servidor (somente no modo tocador). */
  function handleYoutubeCommand(cmd) {
    if (!cmd || typeof cmd.action !== "string") return;
    const params = cmd.params && typeof cmd.params === "object" ? cmd.params : {};
    if (cmd.action === "load") {
      if ("music_id" in params) {
        // arquivo (v2.4): SÓ o id validado; o <audio> busca /api/musicas/<id>/audio (nunca caminho)
        const id = typeof params.music_id === "string" && MUSIC_ID_RE.test(params.music_id) ? params.music_id : null;
        if (id) playFile(trackCache.get(id) || makeTrack(id, null, null, null, null, false), false);
        return;
      }
      const p = sanitizeYtLoad(params);
      if (p) loadYoutube(p);
      return;
    }
    if (cmd.action === "volume" && isNum(params.value)) {
      ytUserVolume = clamp(Math.round(params.value), 0, VOL_MAX);
      youtubeVol.set(ytUserVolume);
      if (!ytDucking) applyVolumes();
      return;
    }
    switch (cmd.action) {
      case "duck": // vale para o YouTube e para o <audio> (mesmo sem o player do YouTube pronto)
        if (!ytDucking) {
          ytDucking = true;
          applyVolumes();
        }
        // rede de segurança: se o "restore" se perder, volta sozinho
        clearTimeout(ytDuckTimer);
        ytDuckTimer = setTimeout(() => {
          if (ytDucking) { ytDucking = false; applyVolumes(); }
        }, 120000);
        break;
      case "restore":
        clearTimeout(ytDuckTimer);
        ytDucking = false;
        applyVolumes();
        break;
      case "play":
        if (fa.id) playAudio();
        else if (ytPlayer && ytReady && ytCurrentVideoId()) ytPlayer.playVideo();
        else queueAdvance("play", true); // nada carregado: começa pela fila (comando remoto: sem aviso na tela da loja)
        break;
      case "pause":
        if (fa.id) audioEl.pause();
        else if (ytPlayer && ytReady) ytPlayer.pauseVideo();
        break;
      case "next": advance("next", true); break;
      case "prev":
        if (fa.id) restartFile();
        else if (ytPlayer && ytReady) { ytNavAt = Date.now(); ytPlayer.previousVideo(); }
        break;
      case "play_index":
        if (ytPlayer && ytReady && Number.isInteger(params.index) && params.index >= 0) ytPlayIndex(params.index);
        break;
      case "seek": // v2.4.1: só um número 0..86400; nada mais do comando é usado
        if (isNum(params.segundos) && params.segundos >= 0 && params.segundos <= 86400) tlApplySeek(params.segundos);
        break;
      default: break;
    }
  }

  // ---- Tempo da música (v2.4.1): barra, relógio e seek ----
  // Tocador: lê direto do <audio>/YT.Player. Controle remoto: interpola a posição que o servidor
  // devolve (posicao_s + idade). O Spotify tem a própria barra (só leitura), mais acima.
  const ytSeek = $("yt-seek");
  const ytSeekFill = $("yt-seek-fill");
  const ytSeekThumb = $("yt-seek-thumb");
  const ytTimeElapsed = $("yt-time-elapsed");
  const ytTimeTotal = $("yt-time-total");
  const TL_TICK_MS = 250; // atualização local: só com o card à vista e a música tocando
  const TL_STEP_S = 5; // setas do teclado
  const TL_HOLD_MS = 2500; // depois de um seek remoto, ignora posições velhas que ainda estejam a caminho
  const TL_COALESCE_MS = 350; // teclas/cliques seguidos viram UM salto
  const TL_PUSH_DELAY_MS = 300; // heartbeat depois do salto (agrupado, para não estourar o limite do servidor)
  const TL_END_MARGIN_S = 0.5; // o salto nunca vai até o fim exato (dispararia "ended" e pularia a faixa)
  const tl = {
    active: false, // há uma faixa em cena
    key: "", // identifica a faixa (origem:id): trocou -> recomeça a âncora
    pos: 0, at: 0, // controle remoto: posição (s) e performance.now() em que ela valia
    dur: null, live: false, playing: false,
    hold: 0, timer: 0, width: 0, ratio: -1, sec: -1, text: "",
    dragging: false, dragPos: 0, keyTarget: null, keyTimer: 0, pushTimer: 0,
  };
  /** Maior alvo de um salto: um pouco antes do fim da faixa. */
  const tlMaxSeek = () => (tl.dur > 0 ? Math.max(0, tl.dur - TL_END_MARGIN_S) : 86400);

  /** "1 minuto e 23 segundos" (leitor de tela). */
  function falado(seconds) {
    const t = Math.max(0, Math.floor(seconds));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = t % 60;
    const parts = [];
    if (h) parts.push(h + (h === 1 ? " hora" : " horas"));
    if (m) parts.push(m + (m === 1 ? " minuto" : " minutos"));
    if (s || !parts.length) parts.push(s + (s === 1 ? " segundo" : " segundos"));
    return parts.length > 1 ? parts.slice(0, -1).join(", ") + " e " + parts[parts.length - 1] : parts[0];
  }

  /** Lê o que esta aba está tocando agora (só modo Tocador). */
  function tlSample() {
    tl.live = false;
    if (fa.id) {
      const d = audioEl.duration;
      const known = fa.meta && fa.meta.duracao_s;
      tl.active = true;
      tl.pos = audioEl.currentTime || 0;
      tl.dur = Number.isFinite(d) && d > 0 ? d : (known > 0 ? known : null);
      tl.playing = filePlaying();
    } else if (ytPlayer && ytReady && ytCurrentVideoId()) {
      let st = -1;
      tl.active = true;
      tl.pos = 0;
      tl.dur = null;
      try {
        st = ytPlayer.getPlayerState();
        tl.pos = Number(ytPlayer.getCurrentTime()) || 0;
        const d = Number(ytPlayer.getDuration());
        tl.dur = Number.isFinite(d) && d > 0 ? d : null;
        const vd = ytPlayer.getVideoData();
        tl.live = !!(vd && vd.isLive);
      } catch (e) { /* player em troca */ }
      if (tl.live) tl.dur = null;
      tl.playing = st === YT_PLAYING;
    } else {
      tl.active = false;
      tl.pos = 0;
      tl.dur = null;
      tl.playing = false;
    }
    return tl;
  }

  /** Posição a mostrar agora (s). */
  function tlPosition() {
    if (tl.dragging) return tl.dragPos;
    if (tl.keyTarget !== null) return tl.keyTarget; // salto do teclado/clique ainda agrupando
    if (ytMode === "player") return tl.pos;
    const p = tl.pos + (tl.playing ? (performance.now() - tl.at) / 1000 : 0);
    return clamp(p, 0, tl.dur || p);
  }

  const tlSeekable = () => tl.active && !tl.live && tl.dur > 0;

  function tlPaint() {
    const pos = tl.active ? Math.max(0, tlPosition()) : 0;
    const dur = tl.active && tl.dur > 0 ? tl.dur : 0;
    const ratio = dur ? clamp(pos / dur, 0, 1) : 0;
    if (Math.abs(ratio - tl.ratio) >= 0.0004 || ratio === 0 || ratio === 1) {
      tl.ratio = ratio;
      ytSeekFill.style.setProperty("transform", "scaleX(" + ratio.toFixed(4) + ")");
      ytSeekThumb.style.setProperty("transform", "translate(" + (ratio * tl.width).toFixed(1) + "px, -50%)");
    }
    const dis = tlSeekable() ? "false" : "true";
    if (ytSeek.getAttribute("aria-disabled") !== dis) ytSeek.setAttribute("aria-disabled", dis);
    setText(ytTimeElapsed, formatTime(pos * 1000));
    ytTimeTotal.classList.toggle("is-live", tl.active && tl.live);
    setText(ytTimeTotal, !tl.active ? "0:00" : tl.live ? "Ao vivo" : dur ? formatTime(dur * 1000) : "--:--");
    const text = !tl.active ? "Nada tocando"
      : tl.live ? falado(pos) + ", ao vivo"
      : dur ? falado(pos) + " de " + falado(dur)
      : falado(pos);
    if (text !== tl.text) {
      tl.text = text;
      ytSeek.setAttribute("aria-valuetext", text);
    }
    const sec = Math.floor(pos);
    if (sec !== tl.sec) {
      tl.sec = sec;
      ytSeek.setAttribute("aria-valuenow", String(sec));
      ytSeek.setAttribute("aria-valuemax", String(Math.floor(dur)));
    }
  }

  /** Relê (modo Tocador), repinta e liga/desliga o relógio local. */
  function tlRefresh() {
    if (ytMode === "player") tlSample();
    tlPaint();
    const run = tl.active && tl.playing && youtubeActive() && !document.hidden;
    if (run && !tl.timer) tl.timer = setInterval(tlRefresh, TL_TICK_MS);
    else if (!run && tl.timer) { clearInterval(tl.timer); tl.timer = 0; }
  }

  /** Controle remoto: guarda o tempo informado pelo servidor (mesma faixa e quase igual = não mexe). */
  function tlIngest(data) {
    const file = data.source === "arquivo" && typeof data.music_id === "string" && MUSIC_ID_RE.test(data.music_id);
    const title = typeof data.now_playing === "string" ? data.now_playing : "";
    const has = !!ytAlive && (file || (title !== "" && title !== IDLE_YT));
    if (!has) {
      tl.active = false; tl.key = ""; tl.playing = false; tl.live = false; tl.pos = 0; tl.dur = null;
      tlRefresh();
      return;
    }
    const fresh = isNum(data.posicao_s) && data.posicao_s >= 0;
    const now = performance.now();
    const idade = isNum(data.posicao_idade_ms) ? Math.max(0, data.posicao_idade_ms) : 0;
    const playing = !!data.is_playing;
    const key = file ? "a:" + data.music_id : "y:" + (data.video_id || title);
    const same = key === tl.key;
    tl.key = key;
    tl.active = true;
    let dur = fresh && isNum(data.duracao_s) && data.duracao_s > 0 ? data.duracao_s : null;
    if (!dur && file && fresh) {
      const t = trackCache.get(data.music_id);
      if (t && t.duracao_s > 0) dur = t.duracao_s;
    }
    tl.dur = dur;
    // contrato: duracao_s null = desconhecida / ao vivo. Posição > 0 sem duração no YouTube = ao vivo
    // (no carregamento a posição ainda é 0 e mostramos só "--:--").
    tl.live = !file && fresh && dur === null && data.posicao_s > 0;
    if (!fresh) {
      tl.pos = 0; tl.at = now; tl.playing = false; // sem posição confiável (aba antiga ou dado velho)
    } else if (same && now < tl.hold) {
      // Logo após um seek nosso: segura só a POSIÇÃO (polls velhos ainda a caminho), mas play/pause
      // vale sempre — re-ancora no ponto atual para o relógio parar/andar na hora.
      if (tl.playing !== playing) { tl.pos = tlPosition(); tl.at = now; tl.playing = playing; }
    } else {
      const novaAgora = data.posicao_s + (playing ? idade / 1000 : 0);
      const atual = same ? tlPosition() : null;
      // mesma faixa e diferença pequena: mantém a âncora (o relógio não “treme” a cada poll)
      if (atual === null || tl.playing !== playing || Math.abs(novaAgora - atual) >= 0.7) {
        tl.pos = data.posicao_s;
        tl.at = now - idade;
      }
      tl.playing = playing;
    }
    tlRefresh();
  }

  /** Pula para `sec` NESTA aba (modo Tocador). Limitado à duração; ignora se nada toca ou se é ao vivo. */
  function tlApplySeek(sec) {
    if (!isNum(sec) || sec < 0) return;
    tlSample();
    if (!tl.active || tl.live) return;
    const target = clamp(sec, 0, tlMaxSeek());
    try {
      if (fa.id) audioEl.currentTime = target;
      else if (ytPlayer && ytReady) ytPlayer.seekTo(target, true);
      else return;
    } catch (e) { return; }
    tl.pos = target;
    tlRefresh();
    // O controle remoto vê a posição nova no próximo poll. Heartbeat ATRASADO e agrupado: vários saltos
    // seguidos viram um só (o servidor limita o heartbeat a 60 por 10 s; estourar deixaria o tocador "offline").
    clearTimeout(tl.pushTimer);
    tl.pushTimer = setTimeout(pushYoutubeState, TL_PUSH_DELAY_MS);
  }

  /** Salto pedido pelo usuário (clique/teclado), com o alvo já limitado a tlMaxSeek(). */
  function tlSendSeek(target) {
    if (ytMode === "player") tlApplySeek(target);
    else youtubeEnqueue("seek", { segundos: Math.round(target * 1000) / 1000 });
  }

  /** Agrupa saltos seguidos (teclas, cliques): mostra o alvo já, e só o ÚLTIMO vira seek/comando. */
  function tlSchedule(target) {
    tl.keyTarget = target;
    if (ytMode !== "player") { tl.pos = target; tl.at = performance.now(); tl.hold = tl.at + TL_HOLD_MS; }
    tlRefresh();
    clearTimeout(tl.keyTimer);
    tl.keyTimer = setTimeout(() => {
      const t = tl.keyTarget;
      tl.keyTarget = null;
      if (t !== null) tlSendSeek(t);
    }, TL_COALESCE_MS);
  }

  /** Clique/arraste: no Tocador aplica na hora; no controle remoto agrupa (um comando por rajada). */
  function tlUserSeek(sec) {
    if (!tlSeekable()) return;
    const target = clamp(sec, 0, tlMaxSeek());
    if (ytMode === "player") {
      clearTimeout(tl.keyTimer); tl.keyTarget = null;
      tlApplySeek(target);
      return;
    }
    tlSchedule(target);
  }

  /** Campos do heartbeat (posicao_s / duracao_s); {} se nada toca. */
  function tlBodyFields() {
    tlSample();
    if (!tl.active) return {};
    let pos = Number.isFinite(tl.pos) ? clamp(tl.pos, 0, 86400) : 0;
    const dur = tl.dur > 0 && tl.dur <= 86400 && !tl.live ? Math.round(tl.dur * 1000) / 1000 : null;
    // YouTube sem duração que NÃO é ao vivo = o player ainda está carregando: manda posição 0, para o
    // controle remoto (que deduz "ao vivo" de duração nula + posição > 0) não piscar o selo "Ao vivo".
    if (!fa.id && dur === null && !tl.live) pos = 0;
    return { posicao_s: Math.round(pos * 1000) / 1000, duracao_s: dur };
  }

  // -- ponteiro (clique/arraste) --
  function tlFromPointer(ev) {
    const r = ytSeek.getBoundingClientRect();
    tl.width = r.width;
    return r.width > 0 ? Math.min(clamp((ev.clientX - r.left) / r.width, 0, 1) * tl.dur, tlMaxSeek()) : 0;
  }
  ytSeek.addEventListener("pointerdown", (ev) => {
    if (!tlSeekable() || (ev.pointerType === "mouse" && ev.button !== 0)) return;
    tl.dragging = true;
    tl.dragPos = tlFromPointer(ev);
    ytSeek.classList.add("is-dragging");
    try { ytSeek.setPointerCapture(ev.pointerId); } catch (e) { /* ignora */ }
    tlPaint();
  });
  ytSeek.addEventListener("pointermove", (ev) => {
    if (!tl.dragging) return;
    tl.dragPos = tlFromPointer(ev);
    tlPaint();
  });
  function tlEndDrag(ev, commit) {
    if (!tl.dragging) return;
    tl.dragging = false;
    ytSeek.classList.remove("is-dragging");
    if (commit) tlUserSeek(tlFromPointer(ev));
    else tlRefresh();
  }
  ytSeek.addEventListener("pointerup", (ev) => tlEndDrag(ev, true));
  ytSeek.addEventListener("pointercancel", (ev) => tlEndDrag(ev, false));
  ytSeek.addEventListener("lostpointercapture", (ev) => tlEndDrag(ev, false));

  // -- teclado: setas ±5 s, Home/End; no controle remoto vários toques viram UM comando --
  ytSeek.addEventListener("keydown", (ev) => {
    if (!tlSeekable() || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const base = tl.keyTarget !== null ? tl.keyTarget : tlPosition();
    let target = null;
    switch (ev.key) {
      case "ArrowRight": case "ArrowUp": target = base + TL_STEP_S; break;
      case "ArrowLeft": case "ArrowDown": target = base - TL_STEP_S; break;
      case "Home": target = 0; break;
      case "End": target = tl.dur; break;
      default: return;
    }
    ev.preventDefault();
    tlSchedule(clamp(target, 0, tlMaxSeek())); // nunca exatamente no fim: isso pularia para a próxima faixa
  });

  // largura da trilha (posição do botão), sem medir a cada quadro
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => {
      tl.width = ytSeek.getBoundingClientRect().width;
      tl.ratio = -1;
      tlPaint();
    }).observe(ytSeek);
  }
  ["seeked", "loadedmetadata", "durationchange", "emptied"].forEach((n) => audioEl.addEventListener(n, () => {
    if (ytMode === "player") tlRefresh();
  }));

  // ---- Heartbeat / estado do tocador ----
  async function pushYoutubeState() {
    if (ytMode !== "player") return;
    tlRefresh();
    if (ytPushBusy) { ytPushAgain = true; return; }
    ytPushBusy = true;
    try {
      // Três estados do tocador: arquivo em cena | YouTube pronto | ocioso (sem player do YouTube —
      // por exemplo sem internet; arquivos locais continuam tocando e o tocador segue "vivo").
      let body;
      let vid = null;
      let pidx = null;
      if (fa.id) {
        const t = fa.meta;
        const name = (t && t.title ? t.title : "Música") + (t && t.artista ? " — " + t.artista : "");
        body = {
          now_playing: name.slice(0, 300), is_playing: filePlaying(), volume: ytUserVolume,
          video_id: null, list_id: null, playlist_ids: [], playlist_index: null,
          source: "arquivo", music_id: fa.id, yt_pronto: !!(ytPlayer && ytReady),
          ...tlBodyFields(),
        };
      } else if (ytPlayer && ytReady) {
        let title = "";
        try {
          const vd = ytPlayer.getVideoData();
          if (vd && vd.title) title = String(vd.title);
        } catch (e) { /* player ainda sem vídeo */ }
        let playing = false;
        try { playing = ytPlayer.getPlayerState() === YT_PLAYING; } catch (e) { /* idem */ }
        if (title !== ytTitle || ytPlayUI.playing !== playing) {
          ytTitle = title;
          applyYoutubeNp(title, playing);
          setText(youtubeNpState, "Tocando nesta aba");
        }
        vid = ytCurrentVideoId();
        const ids = ytPlaylistIds();
        pidx = ytCurrentIndex(ids, vid);
        if (title) setYtThumb(ytqNowThumb, vid);
        body = {
          now_playing: (title || IDLE_YT).slice(0, 300),
          is_playing: playing,
          volume: ytUserVolume,
          video_id: vid,
          list_id: ids.length ? ytCurList : null,
          playlist_ids: ids,
          playlist_index: pidx,
          source: "youtube", music_id: null, yt_pronto: true,
          ...tlBodyFields(),
        };
      } else {
        if (ytTitle !== YT_TITLE_IDLE) { // ocioso: o "tocando agora" mostra o estado vazio (e o play fica discreto)
          ytTitle = YT_TITLE_IDLE;
          applyYoutubeNp("", false);
          setText(youtubeNpState, "Tocando nesta aba");
        }
        body = {
          now_playing: IDLE_YT, is_playing: false, volume: ytUserVolume,
          video_id: null, list_id: null, playlist_ids: [], playlist_index: null,
          source: "youtube", music_id: null, yt_pronto: false, // o servidor recusa tocar YouTube daqui
        };
      }
      await postJSON("/api/youtube/state", body, { timeout: 5000 });
      ytLastPush = Date.now();
      // trocou de vídeo/arquivo/item: atualiza o tile "Fila" sem esperar o próximo poll
      if (fa.id) {
        if (fa.id !== ytLastFile) { ytLastFile = fa.id; scheduler.kick("yt-state"); }
      } else if (vid !== ytLastVid || pidx !== ytLastPlIdx || ytLastFile !== null) {
        ytLastVid = vid;
        ytLastPlIdx = pidx;
        ytLastFile = null;
        scheduler.kick("yt-state");
      }
    } catch (e) { /* tenta de novo no próximo heartbeat */ }
    ytPushBusy = false;
    if (ytPushAgain) { ytPushAgain = false; pushYoutubeState(); }
  }

  // ---- Long-poll de comandos (modo tocador) ----
  function stopYoutubeLoop() {
    if (ytLoopCtrl) { ytLoopCtrl.abort(); ytLoopCtrl = null; }
  }

  function startYoutubeLoop() {
    stopYoutubeLoop();
    const ctrl = new AbortController();
    ytLoopCtrl = ctrl;
    runYoutubeLoop(ctrl);
  }

  async function runYoutubeLoop(ctrl) {
    const signal = ctrl.signal;
    let backoff = 1000;
    let since = 0;

    // 1) "Primar": pega o last_id e ignora comandos antigos
    while (!signal.aborted) {
      try {
        const { ok, data } = await getJSON("/api/youtube/commands?since=0&wait=0", { timeout: 8000, signal });
        if (!ok || !data.ok) throw new Error("resposta inválida");
        since = Number.isInteger(data.last_id) ? data.last_id : 0;
        break;
      } catch (e) {
        if (signal.aborted) return;
        await sleep(backoff, signal);
        backoff = Math.min(backoff * 2, 15000);
      }
    }

    // 2) Laço de long-poll (wait curto, ver YT_POLL_WAIT_S) com backoff em erro
    backoff = 1000;
    while (!signal.aborted) {
      const started = Date.now();
      try {
        const { ok, data } = await getJSON("/api/youtube/commands?since=" + since + "&wait=" + YT_POLL_WAIT_S, { timeout: 12000, signal });
        if (signal.aborted) return;
        if (!ok || !data.ok || !Array.isArray(data.commands)) throw new Error("resposta inválida");
        backoff = 1000;
        for (const cmd of data.commands) {
          if (cmd && Number.isInteger(cmd.id) && cmd.id > since) since = cmd.id;
          try { handleYoutubeCommand(cmd); } catch (e) { /* um comando ruim não derruba o laço */ }
        }
        // servidor reiniciado: os ids recomeçaram
        if (Number.isInteger(data.last_id) && data.last_id < since) since = data.last_id;
        // proteção contra resposta imediata em laço
        if (!data.commands.length && Date.now() - started < 300) await sleep(1000, signal);
        // heartbeat dentro do laço: fetch não sofre o throttling de timers de abas ocultas
        if (Date.now() - ytLastPush > 2500) pushYoutubeState();
      } catch (e) {
        if (signal.aborted) return;
        await sleep(backoff, signal);
        backoff = Math.min(backoff * 2, 15000);
      }
    }
  }

  // ---- Troca de modo ----
  const ytModeGroup = initGroup(youtubeModeSwitch, {
    role: "radio",
    onSelect: (mode) => applyYoutubeMode(mode, true),
  });

  function applyYoutubeMode(mode, persist) {
    const next = mode === "player" ? "player" : "control";
    const wasPlayer = ytMode === "player";
    ytMode = next;
    if (persist) store.set(LS.ytMode, next);
    ytModeGroup.set(next, true);

    const apply = () => { ytScreen.hidden = next !== "player"; };
    if (persist) withTransition("source", apply, () => playEnter(ytScreen));
    else apply();

    stopYoutubeLoop();
    if (next === "player") {
      youtubeVol.force(ytUserVolume);
      applyVolumes();
      setText(youtubeNpState, "Tocando nesta aba");
      ensureYoutubePlayer();
      startYoutubeLoop();
      scheduler.kick("yt-heartbeat");
    } else {
      if (wasPlayer) {
        destroyYoutubePlayer();
        stopFile(); // esta aba deixou de ser o tocador: o <audio> para junto
      }
      applyYoutubeNp("", false);
      setText(youtubeNpState, idleEyebrow());
      ytTitle = "";
      scheduler.kick("yt-state");
    }
    tl.key = ""; tl.active = false; tl.playing = false; tl.live = false; tl.pos = 0; tl.dur = null; // recomeça do zero no novo modo
    clearTimeout(tl.keyTimer); clearTimeout(tl.pushTimer); tl.keyTarget = null; // salto agrupado pendente não vale no novo modo
    syncPanes(); // o modo mudou: o pane do YouTube pode precisar (ou não) ficar fora da tela
    libUpdateBanner();
    scheduler.refresh();
  }

  // ---- Link + Carregar ----
  function doYoutubeLoad() {
    const raw = youtubeLink.value.trim();
    const parsed = parseYouTubeUrl(raw);
    if (parsed.error) {
      toast(parsed.error, raw ? "error" : "warn");
      youtubeLink.focus();
      return;
    }
    // Link de Mix: o painel avisa o que mudou (o Mix do YouTube não toca igual no player incorporado)
    const note = parsed.mix ? " Link de Mix: toca só a música do link." : "";
    if (ytMode === "player") {
      ensureYoutubePlayer();
      loadYoutube(parsed);
      toast("Tocando agora nesta aba." + note, "info", { duration: parsed.mix ? 5000 : 2500 });
    } else {
      youtubeEnqueue("load", { url: raw }).then((ok) => {
        if (ok) toast("Link enviado ao tocador." + note, "success", { duration: parsed.mix ? 5000 : 2800 });
      });
    }
  }
  btnYoutubeLoad.addEventListener("click", doYoutubeLoad);
  youtubeLink.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); doYoutubeLoad(); }
  });

  // ---- Transporte (local no modo tocador, remoto no controle) ----
  function playerUnavailable() {
    toast("O player do YouTube ainda está carregando. Tente em instantes.", "info");
  }

  /** Tocar/pausar no modo tocador: o que estiver em cena (arquivo ou YouTube); sem nada, começa pela fila. */
  async function playPressedOnPlayer() {
    if (fa.id) {
      if (audioEl.paused || audioEl.ended) playAudio();
      else audioEl.pause();
      return;
    }
    if (!(ytPlayer && ytReady && ytCurrentVideoId())) {
      if (await queueAdvance("play")) return;
      if (!ytPlayer || !ytReady) { ensureYoutubePlayer(); if (ytqItems.length === 0) playerUnavailable(); }
      return;
    }
    if (ytPlayer.getPlayerState() === YT_PLAYING) ytPlayer.pauseVideo();
    else ytPlayer.playVideo();
  }

  btnYoutubePlay.addEventListener("click", () => {
    if (ytMode === "player") {
      playPressedOnPlayer();
    } else {
      const wasPlaying = ytPlayUI.playing;
      ytPlayUI.set(!wasPlaying); // feedback imediato; o próximo poll confirma
      youtubeEnqueue(wasPlaying ? "pause" : "play").then((ok) => { if (!ok) ytPlayUI.set(wasPlaying); });
      setTimeout(() => scheduler.kick("yt-state"), 1200);
    }
  });
  btnYoutubeNext.addEventListener("click", () => {
    if (ytMode === "player") advance("next");
    else youtubeEnqueue("next").then(() => setTimeout(() => scheduler.kick("yt-state"), 1500));
  });
  btnYoutubePrev.addEventListener("click", () => {
    if (ytMode === "player") {
      if (fa.id) restartFile();
      else if (ytPlayer && ytReady) { ytNavAt = Date.now(); ytPlayer.previousVideo(); }
      else playerUnavailable();
    } else {
      youtubeEnqueue("prev");
    }
  });

  // ======================================================================
  // 16c. Minhas músicas (biblioteca, envio de arquivos, ações em lote)
  // ======================================================================
  // Contrato v2.4: GET /api/musicas (lista, busca, pastas), POST /api/musicas/enviar (multipart, por XHR),
  // /remover e /abrir-pasta (só no PC da loja) e /atualizar. As músicas entram na MESMA fila do YouTube
  // (itens kind "arquivo"). O navegador só conhece ids opacos: tocar = id na fila ou comando "load".
  // Títulos, artistas e nomes de arquivo são dados de terceiros: entram no DOM só por textContent.
  const MB = 1024 * 1024;
  const LIB_PAGE = 40; // músicas por página
  const LIB_FORMATOS = [".mp3", ".m4a", ".aac", ".ogg", ".opus", ".wav", ".flac"];

  const libTile = $("tile-lib");
  const libTotal = $("lib-total");
  const btnLibOpen = $("btn-lib-open");
  const btnLibRefresh = $("btn-lib-refresh");
  const libBanner = $("lib-banner");
  const libBannerIcon = $("lib-banner-icon");
  const libBannerTitle = $("lib-banner-title");
  const libBannerText = $("lib-banner-text");
  const btnLibUseHere = $("btn-lib-use-here");
  const libFile = $("lib-file");
  const btnLibUpload = $("btn-lib-upload");
  const libSendHint = $("lib-send-hint");
  const libUpload = $("lib-upload");
  const libUpTitle = $("lib-up-title");
  const btnLibUpCancel = $("btn-lib-up-cancel");
  const btnLibUpClose = $("btn-lib-up-close");
  const libUpBar = $("lib-up-bar");
  const libUpFill = $("lib-up-fill");
  const libUpNote = $("lib-up-note");
  const libUpList = $("lib-up-list");
  const libUpLive = $("lib-up-live");
  const libFilters = $("lib-filters");
  const libSearch = $("lib-search");
  const libChips = $("lib-chips");
  const libCount = $("lib-count");
  const libBulk = $("lib-bulk");
  const btnLibPlayAll = $("btn-lib-play-all");
  const btnLibPlayAllLabel = $("btn-lib-play-all-label");
  const btnLibAddAll = $("btn-lib-add-all");
  const btnLibAddAllLabel = $("btn-lib-add-all-label");
  const libShuffle = $("lib-shuffle");
  const libBulkNote = $("lib-bulk-note");
  const libStatus = $("lib-status");
  const libStatusText = $("lib-status-text");
  const libList = $("lib-list");
  const libEmpty = $("lib-empty");
  const libEmptyTitle = $("lib-empty-title");
  const libEmptyText = $("lib-empty-text");
  const libEmptyPath = $("lib-empty-path");
  const btnLibEmptyAction = $("btn-lib-empty-action");
  const libMoreBox = $("lib-more");
  const btnLibMore = $("btn-lib-more");
  const libMoreInfo = $("lib-more-info");
  const ytLinkField = $("yt-link-field");
  const ytModeHintYt = $("yt-mode-hint-yt");
  const ytModeHintLib = $("yt-mode-hint-lib");
  const titleYtSetup = $("title-yt-setup");

  const lib = {
    q: "",
    pasta: "", // "" = todas as pastas
    ordem: "recentes", // recentes | titulo
    shuffle: false,
    items: [], // o que está na tela (todas as páginas carregadas)
    total: 0, // total depois dos filtros
    totalAcervo: 0, // total da pasta, sem filtros
    pastas: [],
    versao: -1,
    varrendo: false,
    truncado: false,
    metadados: true, // false: falta o mutagen no PC da loja (só o nome dos arquivos aparece)
    envio: { habilitado: true, max_arquivos: 20, max_bytes_arquivo: 100 * MB, max_bytes_total: 100 * MB, formatos: LIB_FORMATOS },
    pastaLocal: "",
    loaded: false,
    loading: false,
    failed: false,
    seq: 0, // cada carga invalida a anterior
    ctrl: null,
    curId: null, // música em cena (destaque na lista)
    curPlaying: false,
    busy: false, // "Tocar pasta" / "Adicionar à fila" em andamento
    listSig: "",
    chipsSig: "",
    scanTimer: 0,
  };
  const libActive = () => sourceGroup.value === "musicas" && musicVisible();
  const libSortGroup = initGroup($("lib-sort"), {
    role: "radio",
    onSelect: (ordem) => {
      lib.ordem = ordem === "titulo" ? "titulo" : "recentes";
      libSavePrefs();
      libReload(false);
    },
  });

  function libLoadPrefs() {
    try {
      const p = JSON.parse(store.get(LS.lib) || "null");
      if (p && (p.ordem === "recentes" || p.ordem === "titulo")) lib.ordem = p.ordem;
      if (p && p.shuffle === true) lib.shuffle = true;
    } catch (e) { /* preferências corrompidas: usa o padrão */ }
    libSortGroup.set(lib.ordem, true);
    libShuffle.checked = lib.shuffle;
  }
  function libSavePrefs() {
    store.set(LS.lib, JSON.stringify({ ordem: lib.ordem, shuffle: lib.shuffle }));
  }

  /** Bloco do meio do painel (e título/dica do bloco "tocador") conforme a fonte: YouTube x Minhas músicas. */
  function syncTocadorPanel(src) {
    const musicas = src === "musicas";
    libTile.hidden = !musicas;
    tileNpYt.classList.toggle("is-musicas", musicas); // sem o quadro de vídeo grande: aqui o som é o que importa
    ytLinkField.hidden = musicas;
    ytModeHintYt.hidden = musicas;
    ytModeHintLib.hidden = !musicas;
    setText(titleYtSetup, musicas ? "Tocador da loja" : "Configurar YouTube");
    if (musicas) libUpdateBanner();
  }

  /** Destaque da música em cena na lista (e equalizador quando está tocando). */
  function setCurrentMusic(id, playing) {
    const cid = id || null;
    if (lib.curId === cid && lib.curPlaying === !!playing) return;
    lib.curId = cid;
    lib.curPlaying = !!playing;
    libSyncCurrent();
  }
  function libSyncCurrent() {
    for (const li of libList.children) {
      const cur = !!lib.curId && li.dataset.key === lib.curId;
      li.classList.toggle("is-current", cur);
      li.classList.toggle("is-playing", cur && lib.curPlaying);
      if (cur) li.setAttribute("aria-current", "true");
      else li.removeAttribute("aria-current");
    }
  }

  // ---- Aviso: onde as músicas vão tocar ----
  function noTocadorToast(item) {
    const o = { duration: 9000 };
    if (!isRemote()) {
      o.action = {
        label: "Usar este computador",
        onClick: () => {
          applyYoutubeMode("player", true);
          if (item) playFile(item, false);
        },
      };
    }
    toast("Nenhum Tocador da loja aberto. As músicas só tocam quando o computador das caixas está com o painel aberto em Tocador da loja.", "warn", o);
  }

  function libUpdateBanner() {
    if (libTile.hidden) return;
    let tone = "";
    let title = "";
    let text = "";
    let button = false;
    if (ytMode === "player") {
      tone = "ok";
      title = "Esta aba é o Tocador da loja";
      text = "As músicas saem nas caixas deste computador.";
    } else if (ytAlive === true) {
      tone = "ok";
      title = "Tocador da loja ativo";
      text = "As músicas saem nas caixas do computador da loja.";
    } else if (ytAlive === false) {
      tone = "warn";
      title = "Nenhum Tocador da loja aberto";
      if (isRemote()) {
        text = "Abra o Proclamare no computador da loja e escolha “Tocador da loja” para as músicas tocarem.";
      } else {
        text = "As músicas só tocam quando o computador das caixas está em “Tocador da loja”. Este é o computador da loja?";
        button = true;
      }
    }
    libBanner.hidden = !tone;
    if (!tone) return;
    libBanner.classList.toggle("is-warn", tone === "warn");
    libBannerIcon.setAttribute("href", tone === "warn" ? "#i-alert" : "#i-speaker");
    setText(libBannerTitle, title);
    setText(libBannerText, text);
    btnLibUseHere.hidden = !button;
  }
  btnLibUseHere.addEventListener("click", () => applyYoutubeMode("player", true));

  // ---- Carregar a lista ----
  const posInt = (v, d) => (Number.isInteger(v) && v > 0 ? v : d);

  /** Valida a resposta de GET /api/musicas (nunca confia no formato). */
  function libParse(data) {
    if (!data || data.ok !== true || !Array.isArray(data.itens)) return null;
    const items = [];
    for (const it of data.itens.slice(0, 100)) {
      const t = trackFromLib(it);
      if (t) items.push(Object.assign({}, t, { pasta: str(it.pasta, 300), formato: str(it.formato, 8).toLowerCase() }));
    }
    const pastas = [];
    if (Array.isArray(data.pastas)) {
      for (const p of data.pastas.slice(0, 300)) {
        if (p && typeof p.nome === "string" && p.nome && Number.isInteger(p.total) && p.total >= 0) {
          pastas.push({ nome: p.nome.slice(0, 300), total: p.total });
        }
      }
    }
    const e = data.envio && typeof data.envio === "object" ? data.envio : {};
    const formatos = Array.isArray(e.formatos) ? e.formatos.filter((x) => typeof x === "string" && /^\.[a-z0-9]{2,5}$/.test(x)).slice(0, 20) : [];
    return {
      versao: Number.isInteger(data.versao) ? data.versao : 0,
      total: Number.isInteger(data.total) && data.total >= 0 ? data.total : items.length,
      totalAcervo: Number.isInteger(data.total_acervo) && data.total_acervo >= 0 ? data.total_acervo : items.length,
      pastas,
      items,
      varrendo: data.varrendo === true,
      truncado: data.truncado === true,
      metadados: data.metadados !== false,
      envio: {
        habilitado: e.habilitado !== false,
        max_arquivos: posInt(e.max_arquivos, 20),
        max_bytes_arquivo: posInt(e.max_bytes_arquivo, 100 * MB),
        max_bytes_total: posInt(e.max_bytes_total, 100 * MB),
        formatos: formatos.length ? formatos : LIB_FORMATOS,
      },
      pastaLocal: typeof data.pasta_local === "string" ? data.pasta_local.slice(0, 400) : "",
    };
  }

  function libUrl(offset, limit) {
    const p = new URLSearchParams();
    if (lib.q) p.set("q", lib.q);
    if (lib.pasta) p.set("pasta", lib.pasta);
    p.set("ordem", lib.ordem);
    p.set("offset", String(offset));
    p.set("limit", String(limit));
    return "/api/musicas?" + p.toString();
  }

  async function libFetch(offset, limit, signal) {
    const { ok, data } = await getJSON(libUrl(offset, limit), { signal, timeout: 12000 });
    return ok ? libParse(data) : null;
  }

  function libApplyHead(page) {
    lib.versao = page.versao;
    lib.total = page.total;
    lib.totalAcervo = page.totalAcervo;
    lib.pastas = page.pastas;
    lib.varrendo = page.varrendo;
    lib.truncado = page.truncado;
    lib.metadados = page.metadados;
    lib.envio = page.envio;
    lib.pastaLocal = page.pastaLocal;
    // a pasta escolhida deixou de existir: volta para "Todas"
    if (lib.pasta && !page.pastas.some((p) => p.nome === lib.pasta)) lib.pasta = "";
  }

  /**
   * Carrega do começo (filtro novo / primeira vez) ou, com `keep`, recarrega tudo o que já está na
   * tela (a pasta mudou). Uma carga nova cancela a anterior.
   */
  async function libReload(keep) {
    if (lib.ctrl) lib.ctrl.abort();
    const ctrl = new AbortController();
    lib.ctrl = ctrl;
    const mine = ++lib.seq;
    lib.loading = true;
    libRender();
    try {
      const want = keep ? clamp(lib.items.length, LIB_PAGE, 400) : LIB_PAGE;
      const items = [];
      let head = null;
      while (items.length < want) {
        const page = await libFetch(items.length, Math.min(100, want - items.length), ctrl.signal);
        if (mine !== lib.seq) return;
        if (!page) throw new Error("resposta inválida");
        if (!head) head = page;
        if (!page.items.length) break;
        items.push(...page.items);
        if (items.length >= page.total) break;
      }
      libApplyHead(head);
      lib.items = items;
      lib.loaded = true;
      lib.failed = false;
    } catch (e) {
      if (mine !== lib.seq || (e && (e.name === "AbortError" || e.name === "AuthLockedError"))) return;
      lib.failed = true;
    } finally {
      if (mine === lib.seq) {
        lib.loading = false;
        lib.ctrl = null;
        libRender();
      }
    }
  }

  /** "Carregar mais": a próxima página, sem mexer no que já está na tela. */
  async function libMore() {
    if (lib.loading || !lib.loaded || lib.items.length >= lib.total) return;
    const ctrl = new AbortController();
    lib.ctrl = ctrl;
    const mine = ++lib.seq;
    lib.loading = true;
    libRender();
    let reload = false;
    try {
      const page = await libFetch(lib.items.length, LIB_PAGE, ctrl.signal);
      if (mine !== lib.seq) return;
      if (!page) throw new Error("resposta inválida");
      if (page.versao !== lib.versao) {
        reload = true; // a pasta mudou no meio do caminho: as posições não valem mais
      } else {
        const have = new Set(lib.items.map((t) => t.id));
        lib.items = lib.items.concat(page.items.filter((t) => !have.has(t.id)));
        libApplyHead(page);
      }
    } catch (e) {
      if (mine !== lib.seq || (e && (e.name === "AbortError" || e.name === "AuthLockedError"))) return;
      toast("Não foi possível carregar mais músicas agora.", "error");
    } finally {
      if (mine === lib.seq) {
        lib.loading = false;
        lib.ctrl = null;
        libRender();
      }
    }
    if (reload) libReload(true);
  }

  /** Tarefa do agendador: primeira carga e, depois, só recarrega quando a versão da pasta mudou. */
  async function libPoll() {
    if (lib.loading) return;
    if (!lib.loaded) {
      await libReload(false);
      return;
    }
    try {
      const page = await libFetch(0, 1);
      if (!page) return;
      if (page.versao !== lib.versao) await libReload(true);
    } catch (e) { /* silencioso: tenta no próximo ciclo */ }
  }

  // ---- Desenhar ----
  function fmtFormats(list) {
    const known = LIB_FORMATOS.filter((f) => list.includes(f));
    const names = known.concat(list.filter((f) => !known.includes(f))).map((f) => f.slice(1).toUpperCase());
    return names.length > 1 ? names.slice(0, -1).join(", ") + " e " + names[names.length - 1] : names.join("");
  }

  function libSub(t) {
    const parts = [];
    if (t.artista) parts.push(t.artista);
    if (isNum(t.duracao_s)) parts.push(fmtDur(t.duracao_s));
    return parts.join(" · ");
  }

  function makeLibButton(act, className, iconName) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = className;
    b.dataset.act = act;
    b.appendChild(makeIcon(iconName));
    return b;
  }

  function makeLibRow() {
    const li = document.createElement("li");
    li.className = "lib__item is-new";
    li.addEventListener("animationend", () => li.classList.remove("is-new"), { once: true });
    const row = document.createElement("div");
    row.className = "lib__row";
    const thumb = document.createElement("span");
    thumb.className = "thumb thumb--lib";
    thumb.appendChild(makeIcon("music"));
    const eq = document.createElement("span");
    eq.className = "lib__eq";
    eq.setAttribute("aria-hidden", "true");
    eq.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
    thumb.appendChild(eq);
    const text = document.createElement("span");
    text.className = "lib__text";
    const title = document.createElement("span");
    title.className = "lib__title";
    const sub = document.createElement("span");
    sub.className = "lib__sub";
    text.append(title, sub);
    const acts = document.createElement("div");
    acts.className = "lib__acts";
    const play = makeLibButton("play", "btn btn--icon", "play");
    const add = makeLibButton("add", "btn btn--chip lib__add", "plus");
    const addText = document.createElement("span");
    addText.className = "lib__add-t";
    addText.textContent = "Fila";
    add.appendChild(addText);
    const addList = makeLibButton("addlist", "btn btn--chip lib__add", "list-plus"); // v2.6: "+ Lista"
    const addListText = document.createElement("span");
    addListText.className = "lib__add-t";
    addListText.textContent = "Lista";
    addList.appendChild(addListText);
    acts.append(play, add, addList);
    const rm = makeLibButton("remove", "btn btn--icon lib__rm", "trash");
    const rmText = document.createElement("span");
    rmText.className = "lib__rm-t";
    rmText.textContent = "Remover?";
    rm.appendChild(rmText);
    rm.hidden = isRemote(); // só o PC da loja remove (o servidor recusa o resto com 403)
    acts.appendChild(rm);
    row.append(thumb, text, acts);
    li.appendChild(row);
    li._lib = { thumb, title, sub, play, add, addList, rm };
    return li;
  }

  function updateLibRow(li, t, index) {
    const r = li._lib;
    const name = t.title || "Música";
    if (li.classList.contains("is-new")) li.style.setProperty("--i", String(index));
    setText(r.title, name);
    const sub = libSub(t);
    setText(r.sub, sub);
    r.sub.hidden = !sub;
    setThumbArt(r.thumb, { file: t.id, capa: t.tem_capa });
    const labels = [[r.play, "Tocar agora: "], [r.add, "Adicionar à fila: "], [r.addList, "Adicionar a uma lista: "], [r.rm, "Remover da lista: "]];
    for (const [b, prefix] of labels) {
      const label = prefix + name;
      if (b.getAttribute("aria-label") !== label && !b.classList.contains("is-confirm")) {
        b.setAttribute("aria-label", label);
        b.title = prefix.slice(0, -2);
      }
    }
    const cur = t.id === lib.curId;
    li.classList.toggle("is-current", cur);
    li.classList.toggle("is-playing", cur && lib.curPlaying);
    if (cur) li.setAttribute("aria-current", "true");
    else li.removeAttribute("aria-current");
  }

  /** Quantas músicas há dentro de cada pasta, contando as subpastas (é o que o filtro mostra). */
  function libChipCounts() {
    return lib.pastas.map((p) => {
      const base = p.nome.toLowerCase();
      let n = 0;
      for (const q of lib.pastas) {
        const other = q.nome.toLowerCase();
        if (other === base || other.startsWith(base + "/")) n += q.total;
      }
      return { nome: p.nome, n };
    });
  }

  function makeChip(value, label, count) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "lib__chip";
    b.setAttribute("role", "radio");
    b.dataset.value = value;
    const name = document.createElement("span");
    name.className = "lib__chip-name";
    name.textContent = label;
    const n = document.createElement("span");
    n.className = "lib__chip-n";
    n.textContent = String(count);
    b.append(name, n);
    return b;
  }

  function libRenderChips() {
    const counts = libChipCounts();
    libChips.hidden = counts.length === 0;
    const sig = JSON.stringify([lib.totalAcervo, counts.map((c) => [c.nome, c.n])]);
    if (sig !== lib.chipsSig) {
      lib.chipsSig = sig;
      const focused = document.activeElement && libChips.contains(document.activeElement) ? document.activeElement.dataset.value : null;
      const frag = document.createDocumentFragment();
      frag.appendChild(makeChip("", "Todas", lib.totalAcervo));
      for (const c of counts) frag.appendChild(makeChip(c.nome, c.nome.split("/").join(" › "), c.n));
      libChips.replaceChildren(frag);
      if (focused !== null) {
        const again = Array.from(libChips.children).find((b) => b.dataset.value === focused);
        if (again) again.focus({ preventScroll: true });
      }
    }
    for (const b of libChips.children) {
      const on = b.dataset.value === lib.pasta;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    }
  }

  function libBulkLabels() {
    if (lib.q) return ["Tocar resultados", "Resultados à fila"];
    if (lib.pasta) return ["Tocar pasta", "Adicionar pasta à fila"];
    return ["Tocar tudo", "Adicionar tudo à fila"];
  }

  function libRenderBulk() {
    const show = lib.loaded && lib.total > 0;
    libBulk.hidden = !show;
    if (!show) return;
    const [playLabel, addLabel] = libBulkLabels();
    if (!btnLibPlayAll.classList.contains("is-confirm")) setText(btnLibPlayAllLabel, lib.busy ? "Preparando…" : playLabel);
    setText(btnLibAddAllLabel, addLabel);
    btnLibPlayAll.setAttribute("aria-disabled", String(lib.busy));
    btnLibAddAll.setAttribute("aria-disabled", String(lib.busy));
    const over = lib.total > YT_QUEUE_MAX;
    libBulkNote.hidden = !over;
    if (over) setText(libBulkNote, "Entram até " + YT_QUEUE_MAX + " músicas de uma vez (limite da fila). Use a busca ou uma pasta para escolher melhor.");
  }

  function libRenderSend() {
    const e = lib.envio;
    btnLibUpload.hidden = !e.habilitado;
    setText(
      libSendHint,
      e.habilitado
        ? fmtFormats(e.formatos) + " · até " + Math.floor(e.max_bytes_arquivo / MB) + " MB cada. No celular, escolha da galeria ou dos arquivos."
        : "O envio de músicas está desativado neste computador."
    );
  }

  function libEmptyState() {
    const remote = isRemote();
    if (lib.failed && !lib.loaded) {
      return { title: "Não consegui carregar as músicas", text: "Confira a conexão com o computador da loja e tente de novo.", act: "retry", label: "Tentar de novo" };
    }
    if (!lib.loaded || lib.loading) return null;
    if (lib.totalAcervo === 0 && !lib.varrendo) {
      if (remote) {
        return {
          title: "Nenhuma música ainda",
          text: "Mande músicas do seu aparelho com o botão “Enviar músicas”, ou coloque os arquivos na pasta “Músicas do Proclamare” do computador da loja.",
          act: lib.envio.habilitado ? "upload" : "",
          label: "Enviar músicas",
        };
      }
      return {
        title: "Nenhuma música ainda",
        text: "Baixe suas músicas e coloque na pasta abaixo — elas aparecem aqui sozinhas, em poucos segundos.",
        path: lib.pastaLocal,
        act: "open",
        label: "Abrir pasta",
      };
    }
    if (lib.totalAcervo > 0 && lib.total === 0) {
      return {
        title: "Nada encontrado",
        text: lib.q ? "Nenhuma música combina com “" + truncate(lib.q, 40) + "”." : "Esta pasta não tem músicas.",
        act: "clear",
        label: lib.q ? "Limpar a busca" : "Mostrar todas",
      };
    }
    return null;
  }

  function libRender() {
    const hasAny = lib.totalAcervo > 0;
    btnLibOpen.hidden = isRemote();
    libList.classList.toggle("has-remove", !isRemote());
    libList.setAttribute("aria-busy", String(lib.loading));
    libList.classList.toggle("is-busy", lib.loading && lib.items.length > 0);
    libTotal.hidden = !(lib.loaded && hasAny);
    if (!libTotal.hidden) setText(libTotal, String(lib.totalAcervo));
    libRenderSend();
    libFilters.hidden = !(lib.loaded && hasAny);

    // estado da carga
    let status = "";
    if (!lib.loaded && lib.loading) status = "Carregando suas músicas…";
    else if (lib.loaded && !hasAny && lib.varrendo) status = "Procurando músicas na pasta…";
    libStatus.hidden = !status;
    setText(libStatusText, status);
    // primeira varredura ainda rodando: confere de novo daqui a pouco (sem esperar os 15 s)
    if (lib.loaded && !hasAny && lib.varrendo && !lib.scanTimer) {
      lib.scanTimer = setTimeout(() => { lib.scanTimer = 0; scheduler.kick("lib"); }, 2000);
    }

    const empty = libEmptyState();
    libEmpty.hidden = !empty;
    if (empty) {
      setText(libEmptyTitle, empty.title);
      setText(libEmptyText, empty.text);
      libEmptyPath.hidden = !empty.path;
      if (empty.path) setText(libEmptyPath, empty.path);
      btnLibEmptyAction.hidden = !empty.act || (empty.act === "open" && isRemote());
      if (empty.act) {
        btnLibEmptyAction.dataset.act = empty.act;
        setText(btnLibEmptyAction, empty.label);
      }
    }

    if (lib.loaded) {
      libRenderChips();
      let count;
      if (lib.q) count = lib.total === 0 ? "Nenhuma música encontrada" : lib.total === 1 ? "1 música encontrada" : lib.total + " músicas encontradas";
      else if (lib.pasta) count = lib.total === 1 ? "1 música nesta pasta" : lib.total + " músicas nesta pasta";
      else count = lib.totalAcervo === 1 ? "1 música" : lib.totalAcervo + " músicas";
      if (lib.truncado) count += " (a pasta passou do limite de leitura)";
      if (!lib.metadados) count += " · só os nomes dos arquivos aparecem: rode “Instalar Proclamare” de novo no computador da loja";
      setText(libCount, count);
    }
    libRenderBulk();

    // lista (só mexe no DOM quando algo mudou)
    const sig = lib.items.map((t) => [t.id, t.title, t.artista, t.duracao_s, t.tem_capa].join("|")).join("\n");
    if (sig !== lib.listSig) {
      lib.listSig = sig;
      reconcileList(libList, lib.items, (t) => t.id, makeLibRow, updateLibRow);
    }
    const more = lib.loaded && lib.items.length > 0 && lib.items.length < lib.total;
    libMoreBox.hidden = !more;
    if (more) {
      setText(libMoreInfo, "Mostrando " + lib.items.length + " de " + lib.total);
      btnLibMore.setAttribute("aria-disabled", String(lib.loading));
    }
  }

  // ---- Filtros: busca, pastas, ordem ----
  let libSearchTimer = 0;
  function libApplySearch() {
    clearTimeout(libSearchTimer);
    const q = libSearch.value.trim();
    if (q === lib.q) return;
    lib.q = q;
    libReload(false);
  }
  libSearch.addEventListener("input", () => {
    clearTimeout(libSearchTimer);
    libSearchTimer = setTimeout(libApplySearch, 250);
  });
  libSearch.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); libApplySearch(); }
  });

  function libPickFolder(value) {
    if (value === lib.pasta) return;
    lib.pasta = value;
    libRenderChips();
    libReload(false);
  }
  libChips.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest('[role="radio"]') : null;
    if (b && libChips.contains(b)) libPickFolder(b.dataset.value || "");
  });
  libChips.addEventListener("keydown", (e) => {
    const radios = Array.from(libChips.querySelectorAll('[role="radio"]'));
    const i = radios.indexOf(document.activeElement);
    if (i < 0) return;
    let to = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") to = (i + 1) % radios.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = (i - 1 + radios.length) % radios.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = radios.length - 1;
    if (to < 0) return;
    e.preventDefault();
    radios[to].focus();
    libPickFolder(radios[to].dataset.value || "");
  });

  libShuffle.addEventListener("change", () => {
    lib.shuffle = libShuffle.checked;
    libSavePrefs();
  });
  btnLibMore.addEventListener("click", () => {
    if (btnLibMore.getAttribute("aria-disabled") !== "true") libMore();
  });
  // no computador a lista rola dentro do tile: ao chegar perto do fim, traz a próxima página
  libList.addEventListener("scroll", throttle(() => {
    if (libList.scrollHeight - libList.scrollTop - libList.clientHeight < 140) libMore();
  }, 200), { passive: true });

  // ---- Chamadas ao servidor (JSON) ----
  async function libPost(path, body) {
    try {
      return await postJSON(path, body, { timeout: 10000 });
    } catch (e) {
      return null;
    }
  }
  const libErr = (r, fallback) => (r && typeof r.data.error === "string" && r.data.error ? r.data.error : fallback);

  function flashButton(btn) {
    const use = btn.querySelector("use");
    if (!use) return;
    const old = use.getAttribute("href");
    use.setAttribute("href", "#i-check");
    setTimeout(() => use.setAttribute("href", old), 1400);
  }

  function scrollToQueue() {
    const tile = $("tile-yt-queue");
    tile.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    $("title-yt-queue").setAttribute("tabindex", "-1");
    $("title-yt-queue").focus({ preventScroll: true });
  }

  /** ▶ Tocar agora: nesta aba (se for o tocador) ou comando "load" ao Tocador da loja. */
  async function libPlayNow(t) {
    const name = truncate(t.title || "Música", 60);
    if (ytMode === "player") {
      playFile(t, false);
      toast("Tocando agora: " + name, "success", { duration: 2400 });
      return;
    }
    if (ytAlive === false) {
      noTocadorToast(t);
      return;
    }
    if (await youtubeEnqueue("load", { music_id: t.id }, true)) {
      toast("Enviada ao Tocador da loja: " + name, "success", { duration: 2800 });
      setTimeout(() => scheduler.kick("yt-state"), 1200);
    }
  }

  /** ＋ Fila */
  async function libAddOne(t, btn) {
    if (btn.getAttribute("aria-disabled") === "true") return;
    btn.setAttribute("aria-disabled", "true");
    const data = await ytQueueOp({ op: "add", music_id: t.id });
    btn.removeAttribute("aria-disabled");
    if (!data) return;
    flashButton(btn);
    announceQueue("Música adicionada à fila.");
    toast("Na fila: " + truncate(t.title || "Música", 50), "success", { duration: 3600, action: { label: "Ver fila", onClick: scrollToQueue } });
    const added = normalizeQueue([data.item])[0];
    if (added && !ytqItems.some((i) => i.id === added.id)) renderQueue(ytqItems.concat(added));
    scheduler.kick("yt-state");
  }

  // ---- Remover (só no PC da loja): move para a pasta _removidas, não apaga ----
  let rmArmed = null;
  function rmReset() {
    if (!rmArmed) return;
    clearTimeout(rmArmed.timer);
    rmArmed.btn.classList.remove("is-confirm");
    const li = rmArmed.btn.closest(".lib__item");
    if (li && li._lib) {
      const item = lib.items.find((x) => x.id === li.dataset.key);
      if (item) rmArmed.btn.setAttribute("aria-label", "Remover da lista: " + (item.title || "Música"));
    }
    rmArmed = null;
  }
  async function libRemove(t, btn) {
    if (btn.getAttribute("aria-disabled") === "true") return;
    if (!btn.classList.contains("is-confirm")) { // 1º toque pede confirmação, 2º remove
      rmReset();
      btn.classList.add("is-confirm");
      btn.setAttribute("aria-label", "Confirmar: mover “" + (t.title || "Música") + "” para a pasta de removidas");
      rmArmed = { btn, timer: setTimeout(rmReset, 4000) };
      return;
    }
    rmReset();
    btn.setAttribute("aria-disabled", "true");
    const r = await libPost("/api/musicas/remover", { id: t.id });
    btn.removeAttribute("aria-disabled");
    if (r && r.ok && r.data.ok) {
      toast("Movida para a pasta “_removidas”, dentro de Minhas músicas. Dá para recuperá-la de lá.", "success", { duration: 6500 });
      libReload(true);
      scheduler.kick("yt-state");
    } else {
      toast(libErr(r, "Não foi possível remover agora. Tente de novo."), "error");
    }
  }

  libList.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button[data-act]") : null;
    if (!btn || !libList.contains(btn)) return;
    const li = btn.closest(".lib__item");
    const t = li ? lib.items.find((x) => x.id === li.dataset.key) : null;
    if (!t) return;
    const act = btn.dataset.act;
    if (act === "play") libPlayNow(t);
    else if (act === "add") libAddOne(t, btn);
    else if (act === "addlist") openAddToList(t, btn);
    else if (act === "remove" && !isRemote()) libRemove(t, btn);
  });

  // ---- Ações em pasta: Tocar pasta / Adicionar pasta à fila ----
  /** Ids da seleção atual (pasta, busca ou tudo), na ordem da lista, até o teto da fila. */
  async function libCollectIds() {
    const ids = [];
    const want = Math.min(lib.total, YT_QUEUE_MAX);
    let off = 0;
    while (ids.length < want) {
      const page = await libFetch(off, Math.min(100, want - ids.length));
      if (!page || !page.items.length) break;
      for (const t of page.items) ids.push(t.id);
      off += page.items.length;
    }
    return ids;
  }

  function queueAddedMessage(r) {
    const n = Number.isInteger(r.adicionados) ? r.adicionados : 0;
    let msg = n === 1 ? "1 música entrou na fila." : n + " músicas entraram na fila.";
    if (Number.isInteger(r.cortados) && r.cortados > 0) msg += " A fila encheu: " + r.cortados + " ficaram de fora.";
    if (Number.isInteger(r.ignorados) && r.ignorados > 0) msg += " " + r.ignorados + " não estavam mais na pasta.";
    return msg;
  }

  let playAllTimer = 0;
  function playAllReset() {
    clearTimeout(playAllTimer);
    if (btnLibPlayAll.classList.contains("is-confirm")) {
      btnLibPlayAll.classList.remove("is-confirm");
      libRenderBulk();
    }
  }

  async function libBulkRun(mode) {
    if (lib.busy) return;
    if (mode === "play" && ytqItems.length > 0 && !btnLibPlayAll.classList.contains("is-confirm")) {
      // tocar a pasta SUBSTITUI a fila: pede um segundo toque (igual ao "Limpar fila")
      btnLibPlayAll.classList.add("is-confirm");
      setText(btnLibPlayAllLabel, "Substituir a fila? Toque de novo");
      clearTimeout(playAllTimer);
      playAllTimer = setTimeout(playAllReset, 4500);
      return;
    }
    playAllReset();
    lib.busy = true;
    libRenderBulk();
    try {
      const ids = await libCollectIds();
      if (!ids.length) {
        toast("Não encontrei músicas para adicionar.", "warn");
        return;
      }
      const embaralhar = lib.shuffle;
      if (mode === "add") {
        const r = await ytQueueOp({ op: "add_many", music_ids: ids, posicao: "fim", embaralhar });
        if (r) {
          announceQueue("Músicas adicionadas à fila.");
          toast(queueAddedMessage(r), r.adicionados > 0 ? "success" : "warn", { duration: 4200, action: { label: "Ver fila", onClick: scrollToQueue } });
          scheduler.kick("yt-state");
        }
        return;
      }
      // Tocar pasta: UMA chamada troca a fila e já tira a primeira (o servidor faz tudo sob o mesmo
      // lock: se algo falhar a fila antiga continua; o fim de uma música não "rouba" a segunda).
      const semTocador = ytMode !== "player" && ytAlive === false;
      const r = await ytQueueOp({
        op: "add_many", music_ids: ids, posicao: "fim", embaralhar, substituir: true, tirar_primeiro: !semTocador,
      });
      if (!r) return;
      if (semTocador) {
        renderQueue([]);
        scheduler.kick("yt-state");
        noTocadorToast(null);
        return;
      }
      const first = r.primeiro ? trackFromQueue(r.primeiro) : null;
      if (!first) {
        toast("A fila ficou pronta, mas não consegui começar. Toque em ▶.", "warn");
      } else {
        if (ytMode === "player") playFile(first, false);
        else await youtubeEnqueue("load", { music_id: first.id }, true);
        announceQueue("Fila nova.");
        const n = Number.isInteger(r.adicionados) ? r.adicionados : ids.length;
        let msg = "Tocando " + (n === 1 ? "1 música" : n + " músicas") + (embaralhar ? " em ordem aleatória" : "") + ".";
        if (Number.isInteger(r.cortados) && r.cortados > 0) msg += " A fila encheu: " + r.cortados + " ficaram de fora.";
        toast(msg, "success", { duration: 4200, action: { label: "Ver fila", onClick: scrollToQueue } });
      }
      scheduler.kick("yt-state");
    } catch (e) {
      if (!e || e.name !== "AuthLockedError") toast("Não foi possível falar com o servidor.", "error");
    } finally {
      lib.busy = false;
      libRenderBulk();
    }
  }
  btnLibPlayAll.addEventListener("click", () => libBulkRun("play"));
  btnLibAddAll.addEventListener("click", () => libBulkRun("add"));

  // ---- Abrir pasta / Atualizar ----
  async function libOpenFolder() {
    const r = await libPost("/api/musicas/abrir-pasta", {});
    if (r && r.ok && r.data.ok) toast("Abrindo a pasta no computador da loja…", "success", { duration: 2800 });
    else toast(libErr(r, "Não foi possível abrir a pasta agora."), r && r.status === 429 ? "info" : "error");
  }
  btnLibOpen.addEventListener("click", libOpenFolder);

  async function libRefresh() {
    if (btnLibRefresh.getAttribute("aria-disabled") === "true") return;
    btnLibRefresh.setAttribute("aria-disabled", "true");
    btnLibRefresh.classList.add("is-loading");
    try {
      const antes = lib.versao;
      // "aguardar": o servidor só responde quando a varredura termina (sem adivinhar tempo com sleep)
      const r = await libPost("/api/musicas/atualizar", { aguardar: true });
      if (!r || !r.ok) {
        toast(libErr(r, "Não foi possível atualizar agora."), r && r.status === 429 ? "info" : "error");
        return;
      }
      await libReload(true);
      if (!lib.failed && lib.versao === antes) {
        // nada novo: pode haver um arquivo ainda sendo copiado (o servidor espera ~2 s antes de aceitá-lo)
        await sleep(2300);
        const r2 = await libPost("/api/musicas/atualizar", { aguardar: true });
        if (r2 && r2.ok) await libReload(true);
      }
      if (lib.failed) toast("Não consegui recarregar a lista agora. Tente de novo.", "error");
      else toast("Lista atualizada.", "success", { duration: 2000 });
    } finally {
      btnLibRefresh.removeAttribute("aria-disabled");
      btnLibRefresh.classList.remove("is-loading");
    }
  }
  btnLibRefresh.addEventListener("click", libRefresh);

  btnLibEmptyAction.addEventListener("click", () => {
    const act = btnLibEmptyAction.dataset.act;
    if (act === "open") libOpenFolder();
    else if (act === "upload") libFile.click();
    else if (act === "retry") libReload(false);
    else if (act === "clear") {
      libSearch.value = "";
      lib.q = "";
      lib.pasta = "";
      libRenderChips();
      libReload(false);
    }
  });

  // ---- Enviar músicas (multipart por XHR, com barra de progresso) ----
  const upl = { active: false, xhr: null, cancelled: false };
  const fileExt = (name) => (name.lastIndexOf(".") >= 0 ? name.slice(name.lastIndexOf(".")).toLowerCase() : "");

  /** POST multipart/form-data. Sem Content-Type manual: o navegador põe o boundary (e o Origin). */
  function xhrUpload(files, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      upl.xhr = xhr;
      xhr.open("POST", "/api/musicas/enviar");
      xhr.responseType = "json";
      xhr.setRequestHeader("Accept", "application/json");
      if (atividadeRecente()) xhr.setRequestHeader(CAB_ATIVIDADE, "1"); // v2.8: como no request()
      xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) onProgress(ev.loaded); };
      xhr.onload = () => {
        const body = xhr.response && typeof xhr.response === "object" ? xhr.response : {};
        resolve({ status: xhr.status, data: body });
      };
      xhr.onerror = () => reject(new Error("rede"));
      xhr.ontimeout = () => reject(new Error("tempo"));
      xhr.onabort = () => { const e = new Error("cancelado"); e.name = "AbortError"; reject(e); };
      const form = new FormData();
      for (const f of files) form.append("arquivos", f, f.name);
      xhr.send(form);
    });
  }

  function upItem(ok, nome, motivo) {
    const li = document.createElement("li");
    li.className = "lib__up-item " + (ok ? "is-ok" : "is-bad");
    li.appendChild(makeIcon(ok ? "check" : "alert"));
    const text = document.createElement("span");
    text.className = "lib__up-name";
    text.textContent = nome;
    if (motivo) {
      const why = document.createElement("span");
      why.className = "lib__up-why";
      why.textContent = motivo;
      text.appendChild(why);
    }
    li.appendChild(text);
    return li;
  }

  let upLastPct = -1;
  function libUploadProgress(done, total, count) {
    const pct = total > 0 ? clamp(Math.floor((done / total) * 100), 0, 99) : 0;
    if (pct === upLastPct) return;
    upLastPct = pct;
    libUpFill.style.setProperty("transform", "scaleX(" + (pct / 100).toFixed(2) + ")");
    libUpBar.setAttribute("aria-valuenow", String(pct));
    setText(libUpTitle, "Enviando " + (count === 1 ? "1 música" : count + " músicas") + "… " + pct + "%");
  }

  function libUploadShow(running) {
    libUpload.hidden = false;
    libUpload.classList.toggle("is-done", !running);
    btnLibUpCancel.hidden = !running;
    btnLibUpClose.hidden = running;
    btnLibUpload.setAttribute("aria-disabled", String(running));
  }

  const MSG_STATUS = {
    413: "O envio ficou grande demais. Mande menos músicas de uma vez.",
    429: "Muitos envios seguidos. Espere um minuto e tente de novo.",
    403: "O envio de músicas não está liberado neste computador.",
    507: "O computador da loja está com pouco espaço livre.",
  };

  async function libUploadFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (upl.active) {
      toast("Já há um envio em andamento. Espere terminar.", "info");
      return;
    }
    const env = lib.envio;
    if (!env.habilitado) {
      toast("O envio de músicas está desativado neste computador.", "warn");
      return;
    }
    // 1) o que dá para mandar (o servidor confere tudo de novo; aqui só poupa tráfego e explica cedo)
    const okExt = new Set(env.formatos);
    const accepted = [];
    const refused = [];
    for (const f of files) {
      const nome = String(f.name || "arquivo").slice(0, 120);
      if (!okExt.has(fileExt(nome))) refused.push({ nome, motivo: "Formato não aceito. Use " + fmtFormats(env.formatos) + "." });
      else if (!(f.size > 0)) refused.push({ nome, motivo: "O arquivo está vazio." });
      else if (f.size > env.max_bytes_arquivo) refused.push({ nome, motivo: "Maior que " + Math.floor(env.max_bytes_arquivo / MB) + " MB." });
      else accepted.push(f);
    }
    // 2) lotes: até max_arquivos por vez e sem passar do teto de corpo do servidor
    const batches = [];
    let cur = [];
    let curBytes = 0;
    const cap = Math.floor(env.max_bytes_total * 0.9);
    for (const f of accepted) {
      if (cur.length >= env.max_arquivos || (cur.length && curBytes + f.size > cap)) {
        batches.push(cur);
        cur = [];
        curBytes = 0;
      }
      cur.push(f);
      curBytes += f.size;
    }
    if (cur.length) batches.push(cur);

    upl.active = true;
    upl.cancelled = false;
    upLastPct = -1;
    libUpList.replaceChildren();
    setText(libUpNote, "");
    libUploadShow(true);
    libUploadProgress(0, 1, accepted.length);
    setText(libUpLive, accepted.length ? "Enviando " + accepted.length + " músicas." : "");

    const totalBytes = accepted.reduce((a, f) => a + f.size, 0);
    const sent = []; // nomes das músicas que chegaram
    let doneBytes = 0;
    let stopMsg = "";
    try {
      for (let b = 0; b < batches.length && !upl.cancelled; b++) {
        const batch = batches[b];
        const batchBytes = batch.reduce((a, f) => a + f.size, 0);
        let res;
        try {
          res = await xhrUpload(batch, (loaded) => libUploadProgress(doneBytes + Math.min(loaded, batchBytes), totalBytes, accepted.length));
        } catch (e) {
          if (e && e.name === "AbortError") { upl.cancelled = true; break; }
          stopMsg = "A conexão caiu durante o envio.";
          for (const f of batches.slice(b).flat()) refused.push({ nome: String(f.name).slice(0, 120), motivo: "Não foi enviada: " + stopMsg });
          break;
        }
        doneBytes += batchBytes;
        const d = res.data;
        if ((res.status === 401 && d.auth === "pin_requerido") || (res.status === 403 && d.auth === "pin_nao_configurado")) {
          lockApp(d.auth, d); // sessão caiu no meio do envio
          return;
        }
        if (Array.isArray(d.enviados)) {
          for (const it of d.enviados.slice(0, 100)) {
            const t = trackFromLib(it);
            if (t) sent.push(t.title || "Música");
          }
        }
        if (Array.isArray(d.recusados)) {
          for (const r of d.recusados.slice(0, 100)) {
            if (r && typeof r.nome === "string") refused.push({ nome: r.nome.slice(0, 120), motivo: typeof r.motivo === "string" ? r.motivo.slice(0, 200) : "" });
          }
        }
        if (res.status !== 200 && res.status !== 422) { // 413 (cota), 507 (disco), 429, 403…: não adianta insistir
          stopMsg = (typeof d.error === "string" && d.error) || MSG_STATUS[res.status] || "O servidor não aceitou o envio.";
          // recusa ANTES de olhar os arquivos (sem a lista "recusados"): o lote atual também não foi
          const rest = Array.isArray(d.recusados) ? batches.slice(b + 1) : batches.slice(b);
          for (const f of rest.flat()) refused.push({ nome: String(f.name).slice(0, 120), motivo: "Não foi enviada: " + stopMsg });
          break;
        }
      }
    } finally {
      upl.active = false;
      upl.xhr = null;
    }
    libUploadFinish(sent, refused, stopMsg, files.length);
  }

  function libUploadFinish(sent, refused, stopMsg, totalFiles) {
    const wasCancelled = upl.cancelled;
    upl.cancelled = false;
    const nOk = sent.length;
    const nBad = refused.length;
    libUploadShow(false);
    libUpFill.style.setProperty("transform", "scaleX(1)");
    let title;
    if (wasCancelled) title = "Envio cancelado" + (nOk ? ": " + nOk + (nOk === 1 ? " música já chegou." : " músicas já chegaram.") : ".");
    else if (nOk && !nBad) title = nOk === 1 ? "1 música enviada" : nOk + " músicas enviadas";
    else if (nOk) title = nOk + (nOk === 1 ? " enviada, " : " enviadas, ") + nBad + (nBad === 1 ? " não aceita" : " não aceitas");
    else title = totalFiles === 1 ? "A música não foi aceita" : "Nenhuma música foi aceita";
    setText(libUpTitle, title);
    setText(libUpNote, stopMsg ? stopMsg : nBad ? "Veja abaixo o motivo de cada arquivo que não entrou." : "Elas já aparecem na lista, na pasta “Enviadas”.");
    const frag = document.createDocumentFragment();
    const shown = sent.slice(0, 60);
    for (const nome of shown) frag.appendChild(upItem(true, nome, "Enviada"));
    for (const r of refused.slice(0, 60)) frag.appendChild(upItem(false, r.nome, r.motivo));
    const hidden = sent.length - shown.length + Math.max(0, refused.length - 60);
    if (hidden > 0) {
      const li = document.createElement("li");
      li.className = "lib__up-item";
      li.appendChild(makeIcon("info"));
      const sp = document.createElement("span");
      sp.className = "lib__up-name";
      sp.textContent = "…e mais " + hidden + ".";
      li.appendChild(sp);
      frag.appendChild(li);
    }
    libUpList.replaceChildren(frag);
    setText(libUpLive, title + (stopMsg ? ". " + stopMsg : ""));
    if (nOk) {
      toast(nOk === 1 ? "1 música enviada." : nOk + " músicas enviadas.", "success", { duration: 3200 });
      libReload(true);
      scheduler.kick("lib");
    } else if (!wasCancelled) {
      toast(stopMsg || "Nenhuma música foi aceita. Veja o motivo na lista.", "warn", { duration: 6000 });
    }
  }

  btnLibUpload.addEventListener("click", () => {
    if (btnLibUpload.getAttribute("aria-disabled") === "true") {
      toast("Já há um envio em andamento. Espere terminar.", "info");
      return;
    }
    libFile.click();
  });
  libFile.addEventListener("change", () => {
    const files = Array.from(libFile.files || []);
    libFile.value = ""; // permite escolher os mesmos arquivos de novo
    libUploadFiles(files);
  });
  btnLibUpCancel.addEventListener("click", () => {
    if (upl.xhr) { upl.cancelled = true; upl.xhr.abort(); }
  });
  btnLibUpClose.addEventListener("click", () => {
    libUpload.hidden = true;
    libUpList.replaceChildren();
    btnLibUpload.focus({ preventScroll: true });
  });

  // ---- Início / fim ----
  /** Recomeça do zero (login novo ou sessão que voltou). */
  function libReset() {
    lib.items = [];
    lib.total = 0;
    lib.totalAcervo = 0;
    lib.pastas = [];
    lib.versao = -1;
    lib.loaded = false;
    lib.loading = false;
    lib.failed = false;
    lib.listSig = "";
    lib.chipsSig = "";
    lib.pasta = "";
    lib.q = "";
    lib.busy = false;
    libSearch.value = "";
    libList.replaceChildren();
    libChips.replaceChildren();
  }

  /** A porta de PIN fechou: nada continua falando com o servidor. */
  function libStopAll() {
    if (lib.ctrl) { lib.ctrl.abort(); lib.ctrl = null; }
    lib.seq++;
    clearTimeout(lib.scanTimer);
    lib.scanTimer = 0;
    clearTimeout(libSearchTimer);
    if (upl.xhr) { upl.cancelled = true; try { upl.xhr.abort(); } catch (e) { /* já terminou */ } }
    upl.active = false;
    libUpload.hidden = true;
    playAllReset();
    rmReset();
    libReset();
  }

  libLoadPrefs();

  // ======================================================================
  // 16d. Listas de músicas e Programação de horários (contrato v2.6)
  // ======================================================================
  // Listas (criadas no painel): GET /api/listas, GET/POST /api/listas/<id>, /apagar, /tocar.
  //   O navegador só conhece ids opacos (lista_id de 8 hex, music_id de 16 hex). Nomes e títulos
  //   são dados de terceiros e entram no DOM só por textContent.
  // Programação: GET/POST /api/programacao (substitui a lista inteira, com versão), POST
  //   /api/programacao/<id>/testar ("Tocar agora") e /parar. Mensagens de erro do servidor vêm prontas
  //   em "error"; os motivos do histórico são mapeados por "motivo" (nunca pelo texto).
  const LISTA_ID_RE = /^[0-9a-f]{8}$/;
  const ITEM_ID_RE = /^[0-9a-f]{8}$/;
  const HORA_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  const DATA_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  const ISO_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2})?/;
  const LISTAS_MAX = 50; // iguais ao servidor
  const LISTA_NOME_MAX = 40;
  const LISTA_MUSICAS_MAX = 500;
  const PROG_NOME_MAX = 40;
  const PROG_POLL_MS = 5000;
  const PROG_BG_POLL_MS = 30000;
  const PROG_PROBLEMA_JANELA_MS = 12 * 3600 * 1000; // avisos de "não tocou" valem por 12 h
  const LS_PROG_OK = "proclamare_prog_ok"; // avisos que este aparelho já dispensou
  const DIAS_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const DIAS_LETRA = ["D", "S", "T", "Q", "Q", "S", "S"];
  const DIAS_NOME = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  const PROG_TIPOS = {
    audio: { label: "Áudio", icon: "bell" },
    lista: { label: "Lista", icon: "music" },
    anuncio: { label: "Anúncio", icon: "megaphone" },
    spotify: { label: "Spotify", icon: "music" }, // v2.7: playlist/álbum salvo em "Playlists salvas" (alvo = atalho_id)
  };
  // motivo do histórico -> [frase curta (cabe depois de "não tocou:"), o que fazer]
  const PROG_MOTIVO = {
    tocador_fechado: ["Tocador da loja fechado", "Abra o Proclamare no computador das caixas e escolha “Tocador da loja”. Sem isso as listas não tocam."],
    ocupado: ["havia outro som tocando", "Um anúncio ocupava as caixas na hora e o horário esperou até o limite."],
    atrasado: ["o horário passou", "O item anterior ainda estava tocando quando chegou a vez deste."],
    desligando: ["o Proclamare estava sendo desligado", ""],
    sem_musica: ["a música não está mais na pasta", "Coloque o arquivo de volta na pasta de músicas ou escolha outra música neste horário."],
    formato: ["formato de áudio que não toca em horário", "Use mp3, ogg, wav ou flac."],
    audio_longo: ["áudio longo demais", "Em horário marcado o áudio pode ter até 10 minutos."],
    lista_sem_musicas: ["nada da lista podia tocar", "Confira se as músicas estão na pasta e se o Tocador da loja está aberto."],
    lista_inexistente: ["a lista foi apagada", "Escolha outra lista neste horário."],
    teste_caixas: ["teste das caixas tocando", "O administrador estava com o teste das caixas em loop. Os horários esperam o loop parar."],
    lendo_pasta: ["o Proclamare ainda lia a pasta de músicas", "Isso acontece logo depois de ligar. No próximo horário deve funcionar."],
    sem_internet: ["sem internet para a voz online", "Na voz do anúncio, escolha o motor Auto ou Offline."],
    sem_saida: ["a saída de som não estava disponível", "Confira a caixa ou o cabo e a saída escolhida em “Minhas saídas de som”."],
    ausente: ["a saída de som não estava disponível", "Confira a caixa ou o cabo e a saída escolhida em “Minhas saídas de som”."],
    em_uso_exclusivo: ["outro programa usava a saída de som", "Desligue o modo exclusivo do outro programa (por exemplo, o Spotify)."],
    motor_contaminado: ["o áudio do Proclamare travou", "Reinicie o Proclamare."],
    motor_travado: ["o áudio do Proclamare travou", "Reinicie o Proclamare."],
    falha_audio: ["o áudio falhou", "Use “Tocar agora” para conferir o som."],
    falha: ["erro inesperado", "Veja o registro do Proclamare no computador da loja."],
    servidor_desligado: ["o Proclamare estava desligado", "O Proclamare ou o computador estava desligado nesse horário."],
    relogio: ["o relógio do computador foi ajustado", "O horário foi pulado quando a hora do PC mudou."],
    // v2.7 (Spotify)
    spotify_desconectado: ["o Spotify não estava conectado", "Abra o painel no computador da loja, em Música > Spotify, e conecte a conta de novo."],
    spotify_sem_aparelho: ["o Spotify não estava aberto no computador da loja", "Abra o aplicativo do Spotify no computador da loja e dê play uma vez, para ele aparecer como aparelho."],
    atalho_inexistente: ["a playlist salva foi apagada", "Escolha outra playlist neste horário."],
    spotify_premium: ["a conta do Spotify não tem acesso", "A conta precisa ser Premium e ser a dona do app ou estar em User Management no painel do Spotify."],
    spotify_limite: ["o Spotify pediu uma pausa", "Foram muitos pedidos seguidos. No próximo horário deve funcionar."],
    spotify_indisponivel: ["o Spotify não respondeu", "Confira a internet do computador da loja. No próximo horário deve funcionar."],
    youtube_indisponivel: ["o player do YouTube não estava pronto", "Abra o Tocador da loja e confira a internet do computador."],
    // v2.7.1: o horário foi apagado ou desativado depois de entrar na fila de espera
    removido: ["o horário foi removido ou desativado antes de tocar", "Alguém apagou ou desativou este horário enquanto ele esperava a vez."],
  };
  const PROG_STATUS = {
    ok: ["Tocou", "badge--ok"],
    nao_tocou: ["Não tocou", "badge--warn"],
    perdido: ["Perdido", "badge--warn"],
    erro: ["Erro", "badge--bad"],
  };

  // ---- Pequenos ajudantes ----
  /** createElement curto (o texto SEMPRE por textContent). */
  function mk(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  /** Botão com ícone e/ou texto; `act` vira data-act (delegação de eventos). */
  function mkBtn(cls, act, icon, label, text) {
    const b = mk("button", cls);
    b.type = "button";
    if (act) b.dataset.act = act;
    if (icon) b.appendChild(makeIcon(icon));
    if (text) b.appendChild(mk("span", "", text));
    if (label) b.setAttribute("aria-label", label);
    return b;
  }

  const plural = (n, um, mais) => n + " " + (n === 1 ? um : mais);
  const upFirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const brDate = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4);
  const isoToDate = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));

  /** Radiogroup de botões (chips): setas/Home/End, aria-checked e tabindex móvel. */
  function bindChipRadio(container, onSelect) {
    const radios = () => Array.from(container.querySelectorAll('[role="radio"]'));
    let current = null;
    function set(value, silent) {
      const all = radios();
      const hit = all.find((b) => b.dataset.value === value) || all[0];
      for (const b of all) {
        b.setAttribute("aria-checked", String(b === hit));
        b.tabIndex = b === hit ? 0 : -1;
      }
      const v = hit ? hit.dataset.value : null;
      const changed = current !== v;
      current = v;
      if (changed && !silent && onSelect) onSelect(v);
    }
    container.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest('[role="radio"]') : null;
      if (b && container.contains(b)) set(b.dataset.value);
    });
    container.addEventListener("keydown", (e) => {
      const all = radios();
      const i = all.indexOf(document.activeElement);
      if (i < 0) return;
      let to = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") to = (i + 1) % all.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = (i - 1 + all.length) % all.length;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = all.length - 1;
      if (to < 0) return;
      e.preventDefault();
      all[to].focus();
      set(all[to].dataset.value);
    });
    return { set, get value() { return current; } };
  }

  /**
   * Cancelar / Esc / clique no fundo de um diálogo de formulário: se algo foi alterado, pergunta antes
   * de descartar (bloco `box` dentro do diálogo; o foco vai para "Continuar editando").
   */
  function bindDiscardGuard(dlg, box, btnYes, btnNo, isDirty, isBusy) {
    function request() {
      if (!dlg.open || isBusy()) return;
      if (!isDirty()) { closeDialogAnimated(dlg); return; }
      box.hidden = false;
      playEnter(box);
      box.scrollIntoView({ block: "nearest" });
      btnNo.focus({ preventScroll: true });
    }
    btnYes.addEventListener("click", () => { box.hidden = true; closeDialogAnimated(dlg); });
    btnNo.addEventListener("click", () => { box.hidden = true; });
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); request(); });
    onBackdropClick(dlg, request);
    return { request, hide() { box.hidden = true; } };
  }

  /** Confirmação em 2 toques (igual ao "Remover" das músicas): o 1º arma o botão, o 2º executa. */
  const armed = { btn: null, timer: 0, restore: null };
  function disarm() {
    if (!armed.btn) return;
    clearTimeout(armed.timer);
    armed.btn.classList.remove("is-confirm");
    if (armed.restore) armed.restore();
    armed.btn = null;
    armed.restore = null;
  }
  function arm(btn, restore, ms) {
    disarm();
    btn.classList.add("is-confirm");
    armed.btn = btn;
    armed.restore = restore;
    armed.timer = setTimeout(disarm, ms || 4500);
  }

  /** Busca músicas da biblioteca (mesma rota da lista de Minhas músicas). */
  async function musicSearch(o) {
    const p = new URLSearchParams();
    if (o.q) p.set("q", o.q);
    if (o.pasta) p.set("pasta", o.pasta);
    p.set("ordem", o.ordem || "titulo");
    p.set("offset", String(o.offset || 0));
    p.set("limit", String(o.limit || 30));
    const { ok, data } = await getJSON("/api/musicas?" + p.toString(), { signal: o.signal, timeout: 12000 });
    return ok ? libParse(data) : null;
  }

  /** Música (da biblioteca ou de uma lista) pronta para a linha do editor. */
  const songFrom = (t, disp) => ({
    tipo: "musica",
    id: t.id, title: t.title || null, artista: t.artista || null, duracao_s: isNum(t.duracao_s) ? t.duracao_s : null,
    tem_capa: t.tem_capa === true, disp,
  });

  /**
   * Item do YouTube (v2.7) pronto para a linha do editor. `yt` = {video_id, list_id, index, start}
   * já validados; `url` só existe em link recém-colado (ainda não salvo): o servidor o interpreta ao gravar.
   * O `id` é uma chave estável só para este painel (repetição e "Desfazer"); nunca vai ao servidor.
   */
  function ytKey(y) {
    // mesma chave do servidor (video_id + list_id + index + start): o mesmo vídeo com outro início é outro item
    // zero em index/start é o mesmo que ausente (o servidor guarda null): sem isto "t=0" ou "index=1" não seriam vistos como repetidos
    return "yt:" + (y.video_id || "") + "|" + (y.list_id || "") + "|" + (Number.isInteger(y.index) && y.index > 0 ? y.index : "") + "|" + (Number.isInteger(y.start) && y.start > 0 ? y.start : "");
  }
  const ytSongFrom = (y, title, url) => ({
    tipo: "youtube", id: ytKey(y), title: title || null, artista: null, duracao_s: null, tem_capa: false, disp: true,
    yt: { video_id: y.video_id || null, list_id: y.list_id || null, index: Number.isInteger(y.index) && y.index > 0 ? y.index : null, start: Number.isInteger(y.start) && y.start > 0 ? y.start : null },
    url: url || "",
  });
  const ytIsPlaylist = (y) => !!y.list_id; // o servidor chama de "playlist" todo item com list_id (kind)

  /** Um item do editor no formato que o servidor aceita em "itens" (v2.7). */
  function songToItem(s) {
    if (s.tipo !== "youtube") return { music_id: s.id };
    if (s.url) return { url: s.url }; // link novo: o servidor interpreta
    const y = {};
    if (s.yt.video_id) y.video_id = s.yt.video_id;
    if (s.yt.list_id) y.list_id = s.yt.list_id;
    if (s.yt.index !== null) y.index = s.yt.index;
    if (s.yt.start !== null) y.start = s.yt.start;
    return { youtube: y };
  }

  /**
   * Corpo de gravação de uma lista. Sem itens do YouTube segue o formato antigo ("musicas": só ids), que
   * qualquer versão do servidor entende; com YouTube usa "itens" (nunca os dois juntos).
   */
  function listBody(songs) {
    if (songs.some((s) => s.tipo === "youtube")) return { itens: songs.map(songToItem) };
    return { musicas: songs.map((s) => s.id) };
  }

  // ======================================================================
  // 16d-1. Listas: seção em "Minhas músicas"
  // ======================================================================
  const listsCount = $("lists-count");
  const btnListNew = $("btn-list-new");
  const listsEmpty = $("lists-empty");
  const listsNote = $("lists-note");
  const listsGrid = $("lists-grid");

  const lists = { loaded: false, failed: false, loading: false, versao: -1, items: [], acervoPronto: true, busyId: "", sig: "" };

  function listsParse(data) {
    if (!data || data.ok !== true || !Array.isArray(data.listas)) return null;
    const items = [];
    for (const l of data.listas.slice(0, LISTAS_MAX)) {
      if (!l || typeof l.id !== "string" || !LISTA_ID_RE.test(l.id) || typeof l.nome !== "string") continue;
      items.push({
        id: l.id,
        nome: l.nome.slice(0, LISTA_NOME_MAX),
        versao: Number.isInteger(l.versao) ? l.versao : 1,
        total: Number.isInteger(l.total) && l.total >= 0 ? l.total : 0,
        youtube: Number.isInteger(l.youtube) && l.youtube >= 0 ? l.youtube : 0, // v2.7: quantos itens são do YouTube (o total conta tudo)
        disponiveis: Number.isInteger(l.disponiveis) && l.disponiveis >= 0 ? l.disponiveis : null, // null: pasta ainda sendo lida
        autorNome: autorNomeLido(l.autor_nome), // v2.8 (P1): só leitura
      });
    }
    return { versao: Number.isInteger(data.versao) ? data.versao : 0, acervoPronto: data.acervo_pronto !== false, items };
  }

  /** GET /api/listas/<id>: {id, nome, versao, songs:[{id,title,artista,duracao_s,tem_capa,disp}]}. */
  function listDetailParse(data) {
    const l = data && data.ok === true && data.lista && typeof data.lista === "object" ? data.lista : null;
    if (!l || typeof l.id !== "string" || !LISTA_ID_RE.test(l.id) || typeof l.nome !== "string") return null;
    const songs = [];
    const raw = Array.isArray(l.itens) ? l.itens : Array.isArray(l.musicas) ? l.musicas : [];
    for (const m of raw.slice(0, LISTA_MUSICAS_MAX)) {
      if (m && m.tipo === "youtube") { // v2.7: vídeo ou playlist do YouTube (sempre disponível)
        const y = sanitizeYtLoad(m);
        if (!y) continue;
        songs.push(ytSongFrom(y, typeof m.titulo === "string" ? m.titulo.slice(0, 200) : null, ""));
        continue;
      }
      if (!m || typeof m.id !== "string" || !MUSIC_ID_RE.test(m.id)) continue;
      if (m.disponivel === true) {
        const t = trackFromLib(m);
        songs.push(songFrom(t || { id: m.id }, true));
      } else {
        songs.push({ tipo: "musica", id: m.id, title: typeof m.titulo === "string" && m.titulo ? m.titulo.slice(0, 200) : null, artista: null, duracao_s: null, tem_capa: false, disp: m.disponivel === false ? false : null });
      }
    }
    return { id: l.id, nome: l.nome.slice(0, LISTA_NOME_MAX), versao: Number.isInteger(l.versao) ? l.versao : 1, songs };
  }

  let listsInflight = null; // a carga em andamento: quem chama de novo espera a MESMA (não devolve "pronto" antes da hora)
  function listsPoll() {
    if (lists.loading && listsInflight) return listsInflight;
    lists.loading = true;
    const run = (async () => {
      try {
        const r = await getJSON("/api/listas", { timeout: 8000 });
        const p = r.ok ? listsParse(r.data) : null;
        if (!p) throw new Error("resposta inválida");
        lists.items = p.items;
        lists.versao = p.versao;
        lists.acervoPronto = p.acervoPronto;
        lists.loaded = true;
        lists.failed = false;
      } catch (e) {
        if (e && e.name === "AuthLockedError") return;
        lists.failed = true;
      } finally {
        lists.loading = false;
        if (listsInflight === run) listsInflight = null;
        listsRender();
      }
    })();
    listsInflight = run;
    return run;
  }

  function makeListCard(l) {
    const li = mk("li", "lcard is-new");
    li.addEventListener("animationend", () => li.classList.remove("is-new"), { once: true });
    const ico = mk("span", "lcard__ico");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(makeIcon("list"));
    const name = mk("span", "lcard__name");
    const sub = mk("span", "lcard__sub");
    const autor = mk("span", "autor lcard__autor"); // v2.8 (P1)
    autor.hidden = true;
    const text = mk("span", "lcard__text");
    text.append(name, sub, autor);
    const edit = mkBtn("btn btn--icon", "edit", "edit");
    const rm = mkBtn("btn btn--icon lcard__rm", "remove", "trash");
    rm.appendChild(mk("span", "lcard__rm-t", "Apagar?"));
    const tools = mk("div", "lcard__tools");
    tools.append(edit, rm);
    const top = mk("div", "lcard__top");
    top.append(ico, text, tools);
    const play = mkBtn("btn btn--primary btn--sm", "play", "play", "", "Tocar");
    const shuf = mkBtn("btn btn--ghost btn--sm", "shuffle", "shuffle", "", "Embaralhar");
    const acts = mk("div", "lcard__acts");
    acts.append(play, shuf);
    const warn = mk("p", "hint lcard__warn");
    li.append(top, acts, warn);
    li._l = { name, sub, autor, play, shuf, edit, rm, warn };
    return li;
  }

  function updateListCard(li, l) {
    const r = li._l;
    setText(r.name, l.nome);
    const falt = l.disponiveis === null ? 0 : Math.max(0, l.total - l.disponiveis);
    // com YouTube misturado, "música" não descreve mais tudo: conta "itens" e diz quantos são do YouTube
    let sub = l.youtube > 0 ? plural(l.total, "item", "itens") + " · " + l.youtube + " do YouTube" : plural(l.total, "música", "músicas");
    if (falt > 0) sub += " · " + plural(falt, "indisponível", "indisponíveis");
    setText(r.sub, sub);
    r.sub.classList.toggle("is-warn", falt > 0);
    pintarAutor(r.autor, l.autorNome);
    const vazia = l.total === 0 || (l.disponiveis === 0 && l.youtube === 0);
    r.warn.hidden = !vazia;
    setText(r.warn, l.total === 0 ? "A lista está vazia. Toque em editar para acrescentar músicas ou links do YouTube." : vazia ? "Nenhuma música desta lista está na pasta agora." : "");
    const busy = !!lists.busyId;
    for (const b of [r.play, r.shuf]) b.setAttribute("aria-disabled", String(vazia || busy));
    r.play.setAttribute("aria-label", "Tocar a lista " + l.nome);
    r.shuf.setAttribute("aria-label", "Tocar a lista " + l.nome + " em ordem aleatória");
    r.edit.setAttribute("aria-label", "Editar a lista " + l.nome);
    r.edit.title = "Editar";
    if (!r.rm.classList.contains("is-confirm")) {
      r.rm.setAttribute("aria-label", "Apagar a lista " + l.nome);
      r.rm.title = "Apagar";
    }
    r.play.classList.toggle("is-loading", busy && lists.busyId === l.id);
  }

  function listsRender() {
    const n = lists.items.length;
    listsCount.hidden = n === 0;
    setText(listsCount, String(n));
    listsEmpty.hidden = !(lists.loaded && n === 0);
    let note = "";
    if (lists.failed && !lists.loaded) note = "Não consegui carregar as listas agora.";
    else if (lists.loaded && !lists.acervoPronto) note = "O Proclamare está lendo a pasta de músicas…";
    listsNote.hidden = !note;
    setText(listsNote, note);
    const cheio = n >= LISTAS_MAX;
    btnListNew.setAttribute("aria-disabled", String(cheio));
    btnListNew.title = cheio ? "Você já tem " + LISTAS_MAX + " listas. Apague uma para criar outra." : "";
    const sig = lists.busyId + "|" + lists.acervoPronto + "|" + auth.modoContas + "|" + lists.items.map((l) => [l.id, l.nome, l.total, l.youtube, l.disponiveis, l.autorNome].join(",")).join(";");
    if (sig !== lists.sig) {
      lists.sig = sig;
      reconcileList(listsGrid, lists.items, (l) => l.id, makeListCard, updateListCard);
    }
  }

  function listsReset() {
    Object.assign(lists, { loaded: false, failed: false, loading: false, versao: -1, items: [], acervoPronto: true, busyId: "", sig: "" });
    listsGrid.replaceChildren();
    disarm();
    listsRender();
  }

  /** Tocar a lista (em ordem ou embaralhada): troca a fila e a música atual. */
  async function listPlay(l, shuffle, btn) {
    if (lists.busyId || btn.getAttribute("aria-disabled") === "true") return;
    const label = btn.querySelector("span");
    const original = label ? label.textContent : "";
    // tocar uma lista SUBSTITUI a música e a fila: se algo está tocando, pede um 2º toque (como "Tocar pasta")
    if ((ytqItems.length > 0 || ytPlayUI.playing) && !btn.classList.contains("is-confirm")) {
      if (label) label.textContent = "Trocar a música?";
      arm(btn, () => { if (label) label.textContent = original; }, 4500);
      return;
    }
    disarm();
    lists.busyId = l.id;
    listsRender();
    try {
      const r = await libPost("/api/listas/" + l.id + "/tocar", { embaralhar: !!shuffle });
      if (r && r.ok && r.data.ok) {
        let msg = "Tocando a lista “" + truncate(l.nome, 30) + "”" + (shuffle ? " em ordem aleatória" : "") + ".";
        if (Number.isInteger(r.data.cortados) && r.data.cortados > 0) msg += " A fila encheu: " + r.data.cortados + " ficaram de fora.";
        if (Number.isInteger(r.data.indisponiveis) && r.data.indisponiveis > 0) msg += " " + plural(r.data.indisponiveis, "música não estava", "músicas não estavam") + " na pasta e foi pulada.";
        const pulados = Number.isInteger(r.data.pulados_youtube) && r.data.pulados_youtube > 0 ? r.data.pulados_youtube : 0;
        if (pulados) msg += " " + plural(pulados, "vídeo do YouTube ficou", "vídeos do YouTube ficaram") + " de fora: o player ainda não carregou.";
        toast(msg, pulados ? "warn" : "success", { duration: pulados ? 7500 : 4800, action: { label: "Ver fila", onClick: scrollToQueue } });
        setTimeout(() => scheduler.kick("yt-state"), 1200);
        scheduler.kick("lib-lists");
      } else if (r && r.status === 409 && r.data.codigo === "sem_tocador") {
        noTocadorToast(null);
      } else if (r && r.status === 409 && r.data.codigo === "youtube_indisponivel") {
        toast("Os vídeos do YouTube desta lista não puderam tocar: o player do Tocador da loja ainda não carregou. Espere alguns segundos e toque de novo.", "info", { duration: 8000 });
      } else if (r && r.status === 404) {
        toast(libErr(r, "Essa lista não existe mais."), "warn");
        scheduler.kick("lib-lists");
      } else {
        toast(libErr(r, r ? "Não foi possível tocar a lista agora." : "Sem resposta do servidor."), r && (r.status === 429 || r.status === 409) ? "info" : "error");
      }
    } finally {
      lists.busyId = "";
      listsRender();
    }
  }

  async function listRemove(l, btn) {
    if (lists.busyId || btn.getAttribute("aria-disabled") === "true") return;
    if (!btn.classList.contains("is-confirm")) {
      btn.setAttribute("aria-label", "Confirmar: apagar a lista " + l.nome + ". As músicas continuam na pasta");
      arm(btn, () => { btn.setAttribute("aria-label", "Apagar a lista " + l.nome); }, 4500);
      return;
    }
    disarm();
    btn.setAttribute("aria-disabled", "true");
    const r = await libPost("/api/listas/" + l.id + "/apagar", { versao: l.versao });
    btn.removeAttribute("aria-disabled");
    if (r && r.ok && r.data.ok) {
      lists.items = lists.items.filter((x) => x.id !== l.id);
      listsRender();
      const usos = prog.itens.filter((i) => i.tipo === "lista" && i.alvo === l.id).length;
      toast("Lista apagada. As músicas continuam na pasta." + (usos ? " " + plural(usos, "horário usava", "horários usavam") + " esta lista e ficou sem música." : ""), usos ? "warn" : "success", { duration: usos ? 8000 : 4200 });
      scheduler.kick("lib-lists");
      scheduler.kick("prog");
    } else {
      toast(libErr(r, r ? "Não foi possível apagar a lista." : "Sem resposta do servidor."), "error");
      scheduler.kick("lib-lists");
    }
  }

  listsGrid.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button[data-act]") : null;
    if (!btn || !listsGrid.contains(btn)) return;
    const li = btn.closest(".lcard");
    const l = li ? lists.items.find((x) => x.id === li.dataset.key) : null;
    if (!l) return;
    const act = btn.dataset.act;
    if (act !== "remove" && armed.btn && armed.btn !== btn) disarm();
    if (act === "play") listPlay(l, false, btn);
    else if (act === "shuffle") listPlay(l, true, btn);
    else if (act === "edit") openListEditor(l.id, null, btn);
    else if (act === "remove") listRemove(l, btn);
  });

  btnListNew.addEventListener("click", () => {
    if (btnListNew.getAttribute("aria-disabled") === "true") {
      toast("Você já tem " + LISTAS_MAX + " listas. Apague uma para criar outra.", "info");
      return;
    }
    openListEditor(null, null, btnListNew);
  });

  // ======================================================================
  // 16d-2. Editor de lista (nome, músicas, ordem)
  // ======================================================================
  const listDialog = $("list-dialog");
  const listForm = $("list-form");
  const listDlgTitle = $("list-dlg-title");
  const listNome = $("list-nome");
  const listNomeCount = $("list-nome-count");
  const listNomeErro = $("list-nome-erro");
  const listSongs = $("list-songs");
  const listSongsCount = $("list-songs-count");
  const listSongsEmpty = $("list-songs-empty");
  const listUndo = $("list-undo");
  const listUndoText = $("list-undo-text");
  const btnListUndo = $("btn-list-undo");
  const btnListAddSongs = $("btn-list-addsongs");
  const listPicker = $("list-picker");
  const listPickQ = $("list-pick-q");
  const listPickFolderBox = $("list-pick-folder-box");
  const listPickFolder = $("list-pick-folder");
  const listPickNote = $("list-pick-note");
  const listPickResults = $("list-pick-results");
  const btnListPickMore = $("btn-list-pick-more");
  const btnListPickAll = $("btn-list-pick-all");
  const listYtLink = $("list-yt-link");
  const listYtErro = $("list-yt-erro");
  const btnListYtAdd = $("btn-list-yt-add");
  const listLive = $("list-live");
  const listError = $("list-error");
  const btnListCancel = $("btn-list-cancel");
  const btnListSave = $("btn-list-save");

  const led = { mode: "new", id: "", versao: 0, songs: [], baseSig: "", busy: false, loading: false, session: 0, keySeq: 0, removed: null, opener: null };
  const ledSig = () => JSON.stringify([listNome.value.trim(), led.songs.map((s) => s.id)]);
  const ledDirty = () => listDialog.open && !led.loading && ledSig() !== led.baseSig;
  const ledGuard = bindDiscardGuard(listDialog, $("list-confirm"), $("btn-list-confirm-yes"), $("btn-list-confirm-no"), ledDirty, () => led.busy);

  function ledAnnounce(text) {
    listLive.textContent = "";
    setTimeout(() => { listLive.textContent = text; }, 30);
  }

  function ledShowError(text) {
    listError.hidden = !text;
    setText(listError, text || "");
  }

  /** Erro do campo "Colar link do YouTube" (validação leve; a final é do servidor). */
  function ledYtError(text) {
    listYtErro.hidden = !text;
    setText(listYtErro, text || "");
    if (text) listYtLink.setAttribute("aria-invalid", "true");
    else listYtLink.removeAttribute("aria-invalid");
  }

  function ledNameError(text) {
    listNomeErro.hidden = !text;
    setText(listNomeErro, text || "");
    if (text) {
      listNome.setAttribute("aria-invalid", "true");
      listNome.setAttribute("aria-describedby", "list-nome-erro");
    } else {
      listNome.removeAttribute("aria-invalid");
    }
  }

  function ledSetBusy(on) {
    led.busy = on;
    btnListSave.classList.toggle("is-loading", on);
    for (const b of [btnListSave, btnListCancel]) {
      if (on) b.setAttribute("aria-disabled", "true");
      else b.removeAttribute("aria-disabled");
    }
    if (!on && led.loading) btnListSave.setAttribute("aria-disabled", "true");
  }

  function makeSongRow(s, i, n) {
    const yt = s.tipo === "youtube";
    const li = mk("li", "lrow" + (yt ? " lrow--yt" : "") + (s.isNew ? " is-new" : "") + (s.disp === false ? " is-missing" : "") + (s.bad ? " is-bad" : ""));
    li.dataset.key = String(s.key);
    s.isNew = false;
    const title = yt ? ytSongTitle(s) : s.title || (s.disp === false ? "Música que saiu da pasta" : "Música");
    const text = mk("span", "lrow__text");
    text.append(mk("span", "lrow__title", title));
    if (yt) {
      // selo distinto: ícone de vídeo + "YouTube · vídeo/playlist"
      const sub = mk("span", "lrow__sub lrow__sub--yt");
      sub.append(makeIcon("video"), mk("span", "", "YouTube · " + (ytIsPlaylist(s.yt) ? "playlist" : "vídeo") + (s.yt.start ? " · começa em " + formatTime(s.yt.start * 1000) : "")));
      text.appendChild(sub);
    } else {
      const sub = s.disp === false ? "Indisponível: o arquivo saiu da pasta (é pulada ao tocar)" : libSub(s);
      if (sub) text.appendChild(mk("span", "lrow__sub", sub));
    }
    if (s.err) text.appendChild(mk("span", "lrow__err", s.err)); // erro do servidor para ESTE item
    const tools = mk("div", "lrow__tools");
    const num = String(i + 1);
    const what = yt ? "o item do YouTube" : "a música";
    tools.append(
      buildToolButton("up", "up", "Subir " + what + " " + num + ": " + truncate(title, 40), i === 0),
      buildToolButton("down", "down", "Descer " + what + " " + num + ": " + truncate(title, 40), i === n - 1),
      buildToolButton("remove", "trash", "Remover da lista " + what + " " + num + ": " + truncate(title, 40), false),
    );
    li.append(mk("span", "lrow__n", num), text, tools);
    return li;
  }

  /** Título de um item do YouTube na lista (o servidor manda o título quando conhece; senão um nome simples). */
  function ytSongTitle(s) {
    if (s.title) return s.title;
    return ytIsPlaylist(s.yt) ? "Playlist do YouTube" : "Vídeo do YouTube";
  }

  function ledFocus(key, what) {
    const li = listSongs.querySelector('.lrow[data-key="' + key + '"]');
    if (!li) return;
    let el = li.querySelector('[data-act="' + what + '"]');
    if (el && el.disabled) el = li.querySelector('[data-act="' + (what === "up" ? "down" : "up") + '"]');
    if (el && !el.disabled) el.focus();
  }

  function ledRenderSongs(focus) {
    const n = led.songs.length;
    listSongs.replaceChildren(...led.songs.map((s, i) => makeSongRow(s, i, n)));
    listSongsEmpty.hidden = n > 0 || led.loading;
    setText(listSongsEmpty, led.loading ? "" : "Nada na lista ainda. Toque em “Adicionar músicas” ou cole um link do YouTube.");
    paintCounter(listSongsCount, n, LISTA_MUSICAS_MAX);
    if (focus) ledFocus(focus.key, focus.what);
    lpickRender();
  }

  const ledByKey = (key) => led.songs.findIndex((s) => String(s.key) === String(key));

  listSongs.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button[data-act]") : null;
    if (!btn || btn.disabled || !listSongs.contains(btn) || led.busy) return;
    const key = btn.closest(".lrow").dataset.key;
    const i = ledByKey(key);
    if (i < 0) return;
    const act = btn.dataset.act;
    if (act === "up" || act === "down") {
      const j = act === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= led.songs.length) return;
      const s = led.songs[i];
      led.songs[i] = led.songs[j];
      led.songs[j] = s;
      ledRenderSongs({ key: s.key, what: act });
      ledAnnounce("Item movido para a posição " + (j + 1) + " de " + led.songs.length + ".");
    } else if (act === "remove") {
      const [gone] = led.songs.splice(i, 1);
      led.removed = { song: gone, index: i };
      setText(listUndoText, "“" + truncate(gone.tipo === "youtube" ? ytSongTitle(gone) : gone.title || "Música", 40) + "” saiu da lista.");
      listUndo.hidden = false;
      const next = led.songs[Math.min(i, led.songs.length - 1)];
      ledRenderSongs(next ? { key: next.key, what: "remove" } : null);
      if (!next) btnListAddSongs.focus();
      ledAnnounce("Item removido da lista. Restam " + led.songs.length + ".");
    }
  });

  btnListUndo.addEventListener("click", () => {
    if (!led.removed || led.songs.length >= LISTA_MUSICAS_MAX) return;
    const { song, index } = led.removed;
    led.removed = null;
    listUndo.hidden = true;
    const at = Math.min(index, led.songs.length);
    led.songs.splice(at, 0, song);
    ledRenderSongs({ key: song.key, what: "remove" });
    ledAnnounce("Item de volta na posição " + (at + 1) + ".");
  });

  /** Acrescenta músicas da biblioteca ao fim da lista (sem repetir). */
  function ledAddTracks(tracks) {
    const have = new Set(led.songs.map((s) => s.id));
    let added = 0;
    let full = false;
    for (const t of tracks) {
      if (have.has(t.id)) continue;
      if (led.songs.length >= LISTA_MUSICAS_MAX) { full = true; break; }
      led.songs.push(Object.assign(songFrom(t, true), { key: ++led.keySeq, isNew: true }));
      have.add(t.id);
      added++;
    }
    if (added) {
      led.removed = null;
      listUndo.hidden = true;
      ledRenderSongs(null);
      ledAnnounce(plural(added, "música adicionada", "músicas adicionadas") + ". A lista tem " + plural(led.songs.length, "item", "itens") + ".");
    }
    if (full) ledShowError("Cada lista pode ter no máximo " + LISTA_MUSICAS_MAX + " itens.");
    return added;
  }

  /** "Colar link do YouTube" -> Adicionar: acrescenta um vídeo ou playlist ao fim da lista. */
  function ledAddYoutube() {
    if (led.busy || led.loading) return false;
    ledShowError("");
    const raw = listYtLink.value.trim();
    const p = parseYouTubeUrl(raw);
    if (p.error) { ledYtError(p.error); listYtLink.focus(); return false; }
    if (led.songs.length >= LISTA_MUSICAS_MAX) { ledYtError("Cada lista pode ter no máximo " + LISTA_MUSICAS_MAX + " itens."); return false; }
    const song = ytSongFrom({ video_id: p.video_id, list_id: p.list_id, index: p.index, start: p.start }, null, raw);
    if (led.songs.some((x) => x.id === song.id)) { ledYtError("Esse link do YouTube já está na lista."); listYtLink.focus(); return false; }
    ledYtError("");
    led.songs.push(Object.assign(song, { key: ++led.keySeq, isNew: true }));
    led.removed = null;
    listUndo.hidden = true;
    listYtLink.value = "";
    ledRenderSongs(null);
    ledAnnounce((ytIsPlaylist(song.yt) ? "Playlist do YouTube adicionada" : "Vídeo do YouTube adicionado") + (p.mix ? " (link de Mix: só o vídeo do link)" : "") + ". A lista tem " + plural(led.songs.length, "item", "itens") + ".");
    const row = listSongs.querySelector('.lrow[data-key="' + song.key + '"]');
    if (row) row.scrollIntoView({ block: "nearest" });
    listYtLink.focus({ preventScroll: true });
    return true;
  }
  btnListYtAdd.addEventListener("click", ledAddYoutube);
  listYtLink.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // Enter no link adiciona o item; não salva a lista
    ledAddYoutube();
  });
  listYtLink.addEventListener("input", () => { if (!listYtErro.hidden) ledYtError(""); });

  listNome.addEventListener("input", () => {
    paintCounter(listNomeCount, listNome.value.length, LISTA_NOME_MAX);
    if (!listNomeErro.hidden) ledNameError("");
    if (!listError.hidden) ledShowError("");
  });

  /** Uma releitura, ~3,5 s depois de abrir: preenche só os títulos que faltam (a edição em andamento não é tocada). */
  function ledRefreshTitles(session) {
    setTimeout(async () => {
      if (session !== led.session || !listDialog.open || led.mode !== "edit" || authLocked) return;
      try {
        const r = await getJSON("/api/listas/" + led.id, { timeout: 10000 });
        if (session !== led.session || !listDialog.open) return;
        const d = r.ok ? listDetailParse(r.data) : null;
        if (!d) return;
        const titles = new Map(d.songs.filter((x) => x.tipo === "youtube" && x.title).map((x) => [x.id, x.title]));
        let changed = false;
        for (const x of led.songs) {
          if (x.tipo === "youtube" && !x.title && !x.url && titles.has(x.id)) { x.title = titles.get(x.id); changed = true; }
        }
        if (!changed) return;
        // redesenha as linhas guardando o foco e a rolagem
        const a = document.activeElement;
        const row = a && listSongs.contains(a) && a.dataset && a.dataset.act ? a.closest(".lrow") : null;
        const focus = row ? { key: row.dataset.key, what: a.dataset.act } : null;
        const top = listSongs.scrollTop;
        ledRenderSongs(focus);
        listSongs.scrollTop = top;
      } catch (e) { /* os títulos são só um enfeite: sem eles segue "Vídeo do YouTube" */ }
    }, 3500);
  }

  async function openListEditor(id, preset, opener) {
    if (listDialog.open || authLocked || shuttingDown) return;
    const session = ++led.session;
    led.mode = id ? "edit" : "new";
    led.id = id || "";
    led.versao = 0;
    led.loading = !!id;
    led.removed = null;
    led.opener = opener || document.activeElement;
    led.songs = (preset || []).map((t) => Object.assign(songFrom(t, true), { key: ++led.keySeq }));
    listNome.value = "";
    paintCounter(listNomeCount, 0, LISTA_NOME_MAX);
    ledNameError("");
    ledShowError("");
    ledYtError("");
    listYtLink.value = "";
    ledGuard.hide();
    listUndo.hidden = true;
    lpickReset();
    setText(listDlgTitle, id ? "Editar lista" : "Nova lista");
    led.baseSig = JSON.stringify(["", []]);
    ledSetBusy(false);
    ledRenderSongs(null);
    if (led.loading) {
      setText(listSongsEmpty, "Carregando a lista…");
      listSongsEmpty.hidden = false;
      btnListSave.setAttribute("aria-disabled", "true");
    }
    listDialog.showModal();
    if (!id) { listNome.focus(); return; }
    btnListCancel.focus();
    try {
      const r = await getJSON("/api/listas/" + id, { timeout: 10000 });
      if (session !== led.session || !listDialog.open) return;
      const d = r.ok ? listDetailParse(r.data) : null;
      if (!d) {
        led.loading = false;
        listSongsEmpty.hidden = true;
        ledShowError(r.status === 404 ? "Essa lista não existe mais." : "Não foi possível abrir a lista agora. Feche e tente de novo.");
        if (r.status === 404) scheduler.kick("lib-lists");
        return;
      }
      led.versao = d.versao;
      led.songs = d.songs.map((s) => Object.assign(s, { key: ++led.keySeq }));
      listNome.value = d.nome;
      paintCounter(listNomeCount, d.nome.length, LISTA_NOME_MAX);
      led.loading = false;
      led.baseSig = ledSig();
      btnListSave.removeAttribute("aria-disabled");
      ledRenderSongs(null);
      listNome.focus();
      // o servidor busca os títulos do YouTube em segundo plano: se faltam, relê UMA vez e só completa os títulos
      if (led.songs.some((x) => x.tipo === "youtube" && !x.title)) ledRefreshTitles(session);
    } catch (err) {
      if (session !== led.session || !listDialog.open) return;
      led.loading = false;
      listSongsEmpty.hidden = true;
      if (!err || err.name !== "AuthLockedError") ledShowError("Sem conexão com o servidor. Feche e tente de novo.");
    }
  }

  // ---- Escolher músicas da biblioteca para a lista ----
  const lpick = { open: false, q: "", pasta: "", items: [], total: 0, loading: false, ctrl: null, seq: 0, timer: 0, foldersFor: false, all: false };

  function lpickReset() {
    if (lpick.ctrl) { lpick.ctrl.abort(); lpick.ctrl = null; }
    clearTimeout(lpick.timer);
    Object.assign(lpick, { open: false, q: "", pasta: "", items: [], total: 0, loading: false, seq: lpick.seq + 1, foldersFor: false, all: false });
    listPicker.hidden = true;
    btnListAddSongs.setAttribute("aria-expanded", "false");
    listPickQ.value = "";
    listPickFolderBox.hidden = true;
    listPickFolder.replaceChildren();
    listPickResults.replaceChildren();
    setText(listPickNote, "");
    btnListPickMore.hidden = true;
    btnListPickAll.hidden = true;
  }

  function lpickFillFolders(pastas) {
    if (lpick.foldersFor) return;
    lpick.foldersFor = true;
    listPickFolderBox.hidden = pastas.length === 0;
    const frag = document.createDocumentFragment();
    const all = mk("option", "", "Todas as pastas");
    all.value = "";
    frag.appendChild(all);
    for (const p of pastas) {
      const o = mk("option", "", p.nome.split("/").join(" › ") + " (" + p.total + ")");
      o.value = p.nome;
      frag.appendChild(o);
    }
    listPickFolder.replaceChildren(frag);
  }

  async function lpickSearch(reset) {
    if (lpick.ctrl) lpick.ctrl.abort();
    const ctrl = new AbortController();
    lpick.ctrl = ctrl;
    const mine = ++lpick.seq;
    lpick.loading = true;
    if (reset) { lpick.items = []; lpick.total = 0; }
    lpickRender();
    try {
      const page = await musicSearch({ q: lpick.q, pasta: lpick.pasta, offset: reset ? 0 : lpick.items.length, limit: 30, signal: ctrl.signal });
      if (mine !== lpick.seq) return;
      if (!page) throw new Error("resposta inválida");
      lpickFillFolders(page.pastas);
      const have = new Set(lpick.items.map((t) => t.id));
      lpick.items = lpick.items.concat(page.items.filter((t) => !have.has(t.id)));
      lpick.total = page.total;
      lpick.failed = false;
      lpick.empty = page.totalAcervo === 0;
    } catch (e) {
      if (mine !== lpick.seq || (e && (e.name === "AbortError" || e.name === "AuthLockedError"))) return;
      lpick.failed = true;
    } finally {
      if (mine === lpick.seq) { lpick.loading = false; lpick.ctrl = null; lpickRender(); }
    }
  }

  function makePickRow(t, inList, problem) {
    const li = mk("li");
    const b = mk("button", "pick");
    b.type = "button";
    b.dataset.id = t.id;
    const thumb = mk("span", "thumb thumb--lib");
    thumb.dataset.icon = "#i-music";
    thumb.appendChild(makeIcon("music"));
    setThumbArt(thumb, { file: t.id, capa: t.tem_capa });
    const text = mk("span", "pick__text");
    text.appendChild(mk("span", "pick__title", t.title || "Música"));
    const sub = problem || libSub(t);
    if (sub) text.appendChild(mk("span", "pick__sub" + (problem ? " is-warn" : ""), sub));
    const state = mk("span", "pick__state");
    if (problem) state.appendChild(makeIcon("alert"));
    else state.appendChild(makeIcon(inList ? "check" : "plus"));
    b.append(thumb, text, state);
    const name = t.title || "Música";
    b.setAttribute("aria-label", inList ? "Já está na lista: " + name : problem ? name + ": " + problem : "Adicionar à lista: " + name);
    if (inList || problem) b.setAttribute("aria-disabled", "true");
    li.appendChild(b);
    return li;
  }

  function lpickRender() {
    if (!lpick.open) return;
    const have = new Set(led.songs.map((s) => s.id));
    const focusId = document.activeElement && listPickResults.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    listPickResults.replaceChildren(...lpick.items.map((t) => makePickRow(t, have.has(t.id), "")));
    if (focusId) {
      const again = listPickResults.querySelector('button[data-id="' + focusId + '"]');
      if (again) again.focus({ preventScroll: true });
    }
    let note = "";
    if (lpick.loading && !lpick.items.length) note = "Procurando…";
    else if (lpick.failed && !lpick.items.length) note = "Não consegui buscar as músicas agora.";
    else if (!lpick.items.length) note = lpick.empty ? "A biblioteca ainda está vazia. Coloque músicas na pasta ou envie pelo botão “Enviar músicas”." : "Nenhuma música encontrada.";
    else note = lpick.items.length < lpick.total ? "Mostrando " + lpick.items.length + " de " + lpick.total + ". Refine a busca ou carregue mais." : plural(lpick.total, "música encontrada", "músicas encontradas") + ".";
    setText(listPickNote, note);
    const more = lpick.items.length < lpick.total;
    btnListPickMore.hidden = !more;
    btnListPickMore.setAttribute("aria-disabled", String(lpick.loading));
    const addable = lpick.total > 0;
    btnListPickAll.hidden = !addable;
    setText(btnListPickAll, lpick.total === 1 ? "Adicionar esta" : "Adicionar todas (" + lpick.total + ")");
    btnListPickAll.setAttribute("aria-disabled", String(lpick.all));
  }

  btnListAddSongs.addEventListener("click", () => {
    lpick.open = !lpick.open;
    listPicker.hidden = !lpick.open;
    btnListAddSongs.setAttribute("aria-expanded", String(lpick.open));
    if (lpick.open) {
      playEnter(listPicker);
      if (!lpick.items.length && !lpick.loading) lpickSearch(true);
      else lpickRender();
      listPickQ.focus({ preventScroll: true });
      listPicker.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
  });
  listPickQ.addEventListener("input", () => {
    clearTimeout(lpick.timer);
    lpick.timer = setTimeout(() => {
      const q = listPickQ.value.trim();
      if (q !== lpick.q) { lpick.q = q; lpickSearch(true); }
    }, 250);
  });
  listPickQ.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // Enter na busca não salva a lista
    clearTimeout(lpick.timer);
    lpick.q = listPickQ.value.trim();
    lpickSearch(true);
  });
  listPickFolder.addEventListener("change", () => { lpick.pasta = listPickFolder.value; lpickSearch(true); });
  btnListPickMore.addEventListener("click", () => {
    if (btnListPickMore.getAttribute("aria-disabled") !== "true") lpickSearch(false);
  });
  listPickResults.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("button.pick") : null;
    if (!b || b.getAttribute("aria-disabled") === "true") return;
    const t = lpick.items.find((x) => x.id === b.dataset.id);
    if (t) ledAddTracks([t]);
  });
  btnListPickAll.addEventListener("click", async () => {
    if (lpick.all || btnListPickAll.getAttribute("aria-disabled") === "true") return;
    lpick.all = true;
    lpickRender();
    try {
      const got = [];
      while (got.length < Math.min(lpick.total, LISTA_MUSICAS_MAX + 100)) {
        const page = await musicSearch({ q: lpick.q, pasta: lpick.pasta, offset: got.length, limit: 100 });
        if (!page || !page.items.length) break;
        got.push(...page.items);
        if (got.length >= page.total) break;
      }
      ledAddTracks(got);
    } catch (e) {
      if (!e || e.name !== "AuthLockedError") ledShowError("Não consegui buscar todas as músicas agora.");
    } finally {
      lpick.all = false;
      lpickRender();
    }
  });

  // ---- Salvar ----
  async function ledSave() {
    if (led.busy || led.loading) return;
    ledShowError("");
    const nome = cleanMsgText(listNome.value, false);
    if (!nome) { ledNameError("Dê um nome à lista."); listNome.focus(); return; }
    if (nome.length > LISTA_NOME_MAX) { ledNameError("O nome pode ter até " + LISTA_NOME_MAX + " letras."); listNome.focus(); return; }
    ledNameError("");
    for (const s of led.songs) { s.bad = false; s.err = ""; }
    // link colado e ainda não adicionado: entra agora (se estiver errado, o aviso aparece no campo e nada é salvo)
    if (listYtLink.value.trim() && !ledAddYoutube()) return;
    const itens = listBody(led.songs);
    ledSetBusy(true);
    try {
      const novo = led.mode === "new";
      const body = Object.assign(novo ? { nome } : { versao: led.versao, nome }, itens);
      const r = await postJSON(novo ? "/api/listas" : "/api/listas/" + led.id, body, { timeout: 15000 });
      if (r.ok && r.data.ok) {
        closeDialogAnimated(listDialog);
        toast(novo ? "Lista criada." : "Lista salva.", "success");
        scheduler.kick("lib-lists");
        scheduler.kick("prog");
        return;
      }
      const d = r.data;
      if (r.status === 409 && d.codigo === "versao_mudou") {
        // outro aparelho mexeu na lista: pega a versão atual e MANTÉM o que foi montado aqui
        try {
          const g = await getJSON("/api/listas/" + led.id, { timeout: 10000 });
          const nd = g.ok ? listDetailParse(g.data) : null;
          if (nd) led.versao = nd.versao;
        } catch (e) { /* o erro abaixo já orienta */ }
        ledShowError("Outro aparelho mexeu nesta lista agora há pouco. Toque em Salvar de novo para gravar a sua versão por cima.");
      } else if (r.status === 409 && d.codigo === "nome_repetido") {
        ledNameError("Já existe uma lista com esse nome.");
        listNome.focus();
      } else if (r.status === 400 && d.campo === "nome") {
        ledNameError(typeof d.error === "string" ? d.error : "O nome da lista é inválido.");
        listNome.focus();
      } else if (r.status === 400 && (d.campo === "musicas" || d.campo === "itens") && Number.isInteger(d.indice) && led.songs[d.indice]) {
        // o servidor aponta o item (posição na ordem enviada): marca a linha e escreve o motivo ali
        const s = led.songs[d.indice];
        const msg = typeof d.error === "string" && d.error ? d.error : s.tipo === "youtube" ? "Esse link do YouTube não pode ser usado." : "Essa música não pode ser usada.";
        s.bad = true;
        s.err = msg;
        ledRenderSongs(null);
        const li = listSongs.querySelector('.lrow[data-key="' + s.key + '"]');
        if (li) li.scrollIntoView({ block: "nearest" });
        ledShowError("Um item da lista precisa de ajuste (marcado em vermelho). Corrija ou remova e salve de novo.");
      } else if (r.status === 404) {
        ledShowError("Essa lista não existe mais. Feche e crie de novo, se quiser.");
        scheduler.kick("lib-lists");
      } else if (r.status === 429) {
        ledShowError("Muitas alterações seguidas. Espere um minuto e tente de novo.");
      } else if (r.status === 413) {
        ledShowError("A lista ficou grande demais para enviar. Tire alguns itens.");
      } else {
        ledShowError(typeof d.error === "string" && d.error ? d.error : "Não foi possível salvar a lista agora.");
      }
    } catch (err) {
      if (!err || err.name !== "AuthLockedError") ledShowError("Sem conexão com o servidor. Tente de novo.");
    } finally {
      ledSetBusy(false);
    }
  }

  listForm.addEventListener("submit", (e) => { e.preventDefault(); ledSave(); });
  btnListCancel.addEventListener("click", ledGuard.request);
  listDialog.addEventListener("close", () => {
    led.session++;
    led.songs = [];
    led.removed = null;
    led.loading = false;
    listYtLink.value = "";
    ledYtError("");
    listSongs.replaceChildren(); // não deixa nomes de músicas parados no DOM
    lpickReset();
    ledGuard.hide();
    ledSetBusy(false);
    if (!shuttingDown && !authLocked && led.opener && led.opener.isConnected) led.opener.focus({ preventScroll: true });
    led.opener = null;
  });

  // ======================================================================
  // 16d-3. "+ Lista" de uma música da biblioteca
  // ======================================================================
  const addlistDialog = $("addlist-dialog");
  const addlistTrack = $("addlist-track");
  const addlistList = $("addlist-list");
  const addlistEmpty = $("addlist-empty");
  const btnAddlistNew = $("btn-addlist-new");
  const addlistError = $("addlist-error");
  const btnAddlistClose = $("btn-addlist-close");
  const atl = { track: null, busy: false, opener: null };

  function atlShowError(text) {
    addlistError.hidden = !text;
    setText(addlistError, text || "");
  }

  function atlRender() {
    const frag = document.createDocumentFragment();
    for (const l of lists.items) {
      const li = mk("li");
      const b = mk("button", "addlist__btn");
      b.type = "button";
      b.dataset.id = l.id;
      const qtd = l.youtube > 0 ? plural(l.total, "item", "itens") : plural(l.total, "música", "músicas");
      b.append(mk("span", "addlist__name", l.nome), mk("span", "addlist__n", qtd));
      b.setAttribute("aria-label", "Adicionar à lista " + l.nome + " (" + qtd + ")");
      li.appendChild(b);
      frag.appendChild(li);
    }
    addlistList.replaceChildren(frag);
    addlistEmpty.hidden = lists.items.length > 0 || !lists.loaded;
    btnAddlistNew.setAttribute("aria-disabled", String(lists.items.length >= LISTAS_MAX));
  }

  function openAddToList(track, opener) {
    if (addlistDialog.open || authLocked || shuttingDown) return;
    atl.track = track;
    atl.opener = opener || null;
    atl.busy = false;
    atlShowError("");
    setText(addlistTrack, "Música: “" + truncate(track.title || "Música", 70) + "”");
    atlRender();
    addlistDialog.showModal();
    (addlistList.querySelector("button") || btnAddlistNew).focus();
    if (!lists.loaded) listsPoll().then(() => { if (addlistDialog.open) atlRender(); });
  }

  async function atlAdd(l, btn) {
    if (atl.busy || !atl.track) return;
    atl.busy = true;
    atlShowError("");
    btn.setAttribute("aria-disabled", "true");
    const track = atl.track;
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const g = await getJSON("/api/listas/" + l.id, { timeout: 10000 });
        const d = g.ok ? listDetailParse(g.data) : null;
        if (!d) {
          atlShowError(g.status === 404 ? "Essa lista não existe mais." : "Não foi possível abrir a lista agora.");
          if (g.status === 404) scheduler.kick("lib-lists");
          return;
        }
        if (d.songs.some((s) => s.id === track.id)) {
          toast("“" + truncate(track.title || "Música", 40) + "” já está na lista “" + truncate(d.nome, 30) + "”.", "info");
          closeDialogAnimated(addlistDialog);
          return;
        }
        if (d.songs.length >= LISTA_MUSICAS_MAX) {
          atlShowError("A lista “" + truncate(d.nome, 30) + "” está cheia (" + LISTA_MUSICAS_MAX + " itens).");
          return;
        }
        // reenvia tudo o que já estava (inclusive itens do YouTube) e acrescenta a música no fim
        const r = await postJSON("/api/listas/" + l.id, Object.assign({ versao: d.versao }, listBody(d.songs.concat(songFrom(track, true)))), { timeout: 12000 });
        if (r.ok && r.data.ok) {
          toast("Adicionada à lista “" + truncate(d.nome, 30) + "”.", "success", { duration: 3200 });
          closeDialogAnimated(addlistDialog);
          scheduler.kick("lib-lists");
          return;
        }
        if (r.status === 409 && r.data.codigo === "versao_mudou" && attempt === 0) continue; // outro aparelho mexeu: tenta com a versão nova
        atlShowError(libErr(r, "Não foi possível adicionar agora."));
        return;
      }
    } catch (err) {
      if (!err || err.name !== "AuthLockedError") atlShowError("Sem conexão com o servidor. Tente de novo.");
    } finally {
      atl.busy = false;
      btn.removeAttribute("aria-disabled");
    }
  }

  addlistList.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("button[data-id]") : null;
    const l = b ? lists.items.find((x) => x.id === b.dataset.id) : null;
    if (b && l) atlAdd(l, b);
  });
  btnAddlistNew.addEventListener("click", () => {
    if (btnAddlistNew.getAttribute("aria-disabled") === "true") {
      atlShowError("Você já tem " + LISTAS_MAX + " listas. Apague uma para criar outra.");
      return;
    }
    const track = atl.track;
    const opener = atl.opener;
    closeDialogAnimated(addlistDialog);
    setTimeout(() => { if (track) openListEditor(null, [track], opener); }, prefersReducedMotion() ? 0 : 230);
  });
  btnAddlistClose.addEventListener("click", () => closeDialogAnimated(addlistDialog));
  onBackdropClick(addlistDialog, () => closeDialogAnimated(addlistDialog));
  addlistDialog.addEventListener("close", () => {
    atl.track = null;
    atl.busy = false;
    addlistList.replaceChildren();
    if (!shuttingDown && !authLocked && atl.opener && atl.opener.isConnected) atl.opener.focus({ preventScroll: true });
  });

  // ======================================================================
  // 16d-4. "Salvar fila como lista" (v2.7): POST /api/listas/da-fila {nome, incluir_atual?}
  // ======================================================================
  const btnQueueSave = $("btn-yt-queue-save");
  const sqDialog = $("savequeue-dialog");
  const sqForm = $("savequeue-form");
  const sqInfo = $("savequeue-info");
  const sqNome = $("savequeue-nome");
  const sqCount = $("savequeue-count");
  const sqNomeErro = $("savequeue-nome-erro");
  const sqAtualBox = $("savequeue-atual-box");
  const sqAtual = $("savequeue-atual");
  const sqError = $("savequeue-error");
  const btnSqCancel = $("btn-savequeue-cancel");
  const btnSqSave = $("btn-savequeue-save");
  const sq = { busy: false, opener: null, session: 0, askAtual: false, soAtual: false };

  /** Há algo tocando agora (YouTube ou arquivo)? Lê o cartão "Tocando agora", que todos os caminhos já mantêm. */
  const queueNowActive = () => !youtubeNpCard.classList.contains("is-idle") && !["Nada tocando", IDLE_YT].includes(youtubeNowPlaying.textContent.trim());

  /** O botão fica "apagado" (e explica por quê) enquanto não há nada tocando nem na fila. */
  function queueSaveSync() {
    const nada = ytqItems.length === 0 && !queueNowActive();
    btnQueueSave.setAttribute("aria-disabled", String(nada));
    btnQueueSave.title = nada ? "Toque uma música ou coloque itens na fila para poder salvar." : "";
  }
  // o cartão "Tocando agora" e a fila mudam por vários caminhos; observar o resultado evita espalhar chamadas
  const queueSaveObs = new MutationObserver(queueSaveSync);
  queueSaveObs.observe(youtubeNpCard, { attributes: true, attributeFilter: ["class"] });
  queueSaveObs.observe(youtubeNowPlaying, { childList: true, characterData: true, subtree: true });
  queueSaveObs.observe(ytqList, { childList: true });
  queueSaveSync();

  function sqShowError(text) {
    sqError.hidden = !text;
    setText(sqError, text || "");
  }
  function sqNameError(text) {
    sqNomeErro.hidden = !text;
    setText(sqNomeErro, text || "");
    if (text) sqNome.setAttribute("aria-invalid", "true");
    else sqNome.removeAttribute("aria-invalid");
  }
  function sqSetBusy(on) {
    sq.busy = on;
    btnSqSave.classList.toggle("is-loading", on);
    for (const b of [btnSqSave, btnSqCancel]) {
      if (on) b.setAttribute("aria-disabled", "true");
      else b.removeAttribute("aria-disabled");
    }
  }

  /** Vai para "Minhas músicas" e mostra as Listas (depois de salvar uma lista nova). */
  function goToLists() {
    if (sourceGroup.value !== "musicas") sourceGroup.set("musicas");
    setTimeout(() => $("lists").scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" }), 160);
  }

  function openSaveQueue(opener) {
    if (sqDialog.open || authLocked || shuttingDown) return;
    if (btnQueueSave.getAttribute("aria-disabled") === "true") {
      toast("Não há nada tocando nem na fila para salvar. Toque uma música ou coloque itens na fila.", "info");
      return;
    }
    sq.opener = opener || btnQueueSave;
    sq.session++;
    const n = ytqItems.length;
    const tocando = queueNowActive();
    // com fila vazia e algo tocando, a lista terá só a música atual (sempre incluída); com fila e música, o usuário decide
    sq.soAtual = n === 0 && tocando;
    sq.askAtual = n > 0 && tocando;
    sqAtualBox.hidden = !sq.askAtual;
    sqAtual.checked = true;
    sqInfo.textContent = sq.soAtual
      ? "A fila está vazia: a lista terá só a música que está tocando agora."
      : "Guarda " + plural(n, "item da fila", "itens da fila") + (tocando ? " e, se você deixar marcado, a música que está tocando agora." : ".") + " Vale para músicas da sua pasta e vídeos do YouTube.";
    sqNome.value = "";
    paintCounter(sqCount, 0, LISTA_NOME_MAX);
    sqNameError("");
    sqShowError("");
    sqSetBusy(false);
    sqDialog.showModal();
    sqNome.focus();
  }

  async function sqSave() {
    if (sq.busy) return;
    sqShowError("");
    const nome = cleanMsgText(sqNome.value, false);
    if (!nome) { sqNameError("Dê um nome à lista."); sqNome.focus(); return; }
    if (nome.length > LISTA_NOME_MAX) { sqNameError("O nome pode ter até " + LISTA_NOME_MAX + " letras."); sqNome.focus(); return; }
    sqNameError("");
    const body = { nome };
    if (sq.soAtual) body.incluir_atual = true;
    else if (sq.askAtual) body.incluir_atual = sqAtual.checked;
    sqSetBusy(true);
    try {
      const r = await postJSON("/api/listas/da-fila", body, { timeout: 15000 });
      const d = r.data;
      if (r.ok && d.ok) {
        closeDialogAnimated(sqDialog);
        const total = d.lista && Number.isInteger(d.lista.total) ? d.lista.total : null;
        let msg = "Lista “" + truncate(nome, 30) + "” salva" + (total !== null ? " com " + plural(total, "item", "itens") : "") + ".";
        const cortados = Number.isInteger(d.cortados) && d.cortados > 0 ? d.cortados : 0;
        if (cortados) msg += " " + plural(cortados, "item ficou", "itens ficaram") + " de fora: o limite é " + LISTA_MUSICAS_MAX + " por lista.";
        const ignorados = Number.isInteger(d.ignorados) && d.ignorados > 0 ? d.ignorados : 0;
        if (ignorados) msg += " " + plural(ignorados, "item repetido ou indisponível foi ignorado", "itens repetidos ou indisponíveis foram ignorados") + ".";
        toast(msg, cortados || ignorados ? "warn" : "success", { duration: 6500, action: { label: "Ver listas", onClick: goToLists } });
        listsPoll();
        return;
      }
      if (r.status === 409 && d.codigo === "fila_vazia") {
        sqShowError("A fila ficou vazia e nada está tocando. Coloque itens na fila e tente de novo.");
      } else if (r.status === 409 && d.codigo === "nome_repetido") {
        sqNameError("Já existe uma lista com esse nome.");
        sqNome.focus();
      } else if (r.status === 409 && d.codigo === "limite_listas") {
        sqShowError("Você já tem " + LISTAS_MAX + " listas. Apague uma para criar outra.");
      } else if (r.status === 409 && d.codigo === "lendo_pasta") {
        sqShowError("O Proclamare ainda está lendo a pasta de músicas. Tente de novo em instantes.");
      } else if (r.status === 400 && d.campo === "nome") {
        sqNameError(typeof d.error === "string" && d.error ? d.error : "O nome da lista é inválido.");
        sqNome.focus();
      } else if (r.status === 404) {
        sqShowError("Este recurso não existe nesta versão do Proclamare. Atualize o programa no computador da loja.");
      } else if (r.status === 429) {
        sqShowError("Muitas alterações seguidas. Espere um minuto e tente de novo.");
      } else {
        sqShowError(typeof d.error === "string" && d.error ? d.error : "Não foi possível salvar a lista agora.");
      }
    } catch (err) {
      if (!err || err.name !== "AuthLockedError") sqShowError("Sem conexão com o servidor. Tente de novo.");
    } finally {
      sqSetBusy(false);
    }
  }

  btnQueueSave.addEventListener("click", () => openSaveQueue(btnQueueSave));
  sqForm.addEventListener("submit", (e) => { e.preventDefault(); sqSave(); });
  sqNome.addEventListener("input", () => {
    paintCounter(sqCount, sqNome.value.length, LISTA_NOME_MAX);
    if (!sqNomeErro.hidden) sqNameError("");
    if (!sqError.hidden) sqShowError("");
  });
  btnSqCancel.addEventListener("click", () => { if (!sq.busy) closeDialogAnimated(sqDialog); });
  sqDialog.addEventListener("cancel", (e) => { e.preventDefault(); if (!sq.busy) closeDialogAnimated(sqDialog); });
  onBackdropClick(sqDialog, () => { if (!sq.busy) closeDialogAnimated(sqDialog); });
  sqDialog.addEventListener("close", () => {
    sq.session++;
    sqSetBusy(false);
    sqNome.value = "";
    if (!shuttingDown && !authLocked && sq.opener && sq.opener.isConnected) sq.opener.focus({ preventScroll: true });
    sq.opener = null;
  });

  // ======================================================================
  // 16e. Programação de horários: bloco, avisos, lista, histórico
  // ======================================================================
  const tabProg = $("tab-prog");
  const tabProgDot = $("tab-prog-dot");
  const progCount = $("prog-count");
  const progClockLine = $("prog-clock-line");
  const progClock = $("prog-clock");
  const btnProgNew = $("btn-prog-new");
  const progAlerts = $("prog-alerts");
  const progNext = $("prog-next");
  const progNextList = $("prog-next-list");
  const progStatus = $("prog-status");
  const progList = $("prog-list");
  const progEmpty = $("prog-empty");
  const progFailed = $("prog-failed");
  const progHist = $("prog-hist");
  const progHistCount = $("prog-hist-count");
  const progHistList = $("prog-hist-list");

  /** Avisos já dispensados neste aparelho (chave = "quando|id"). */
  function progLoadDismissed() {
    try {
      const a = JSON.parse(store.get(LS_PROG_OK) || "[]");
      return new Set(Array.isArray(a) ? a.filter((x) => typeof x === "string").slice(-60) : []);
    } catch (e) {
      return new Set();
    }
  }

  const prog = {
    loaded: false, failed: false, loading: false, saving: false, versao: -1,
    seq: 0, // contador de pedidos: um GET atrasado (que já ficou para trás de outro pedido ou de uma gravação) é descartado
    agora: null, // {hora:"HH:MM", data:"AAAA-MM-DD", iso} do PC da loja
    limites: { itens: 100, audioMaxS: 600, formatos: ["flac", "mp3", "ogg", "wav"] },
    itens: [], proximas: [], historico: [], tocando: null, tocadorVivo: null, acervoPronto: true,
    busyId: "", dismissed: progLoadDismissed(),
    sig: { alerts: "", next: "", list: "", hist: "" },
  };
  /** O bloco está à vista? (no computador, sempre; no celular, só na aba Horários) */
  const progVisible = () => pode("programacao") && (!tabModeMQ.matches || activeTab === "prog"); // v2.8: sem a capacidade, nunca à vista

  // ---- Leitura (nunca confia no formato) ----
  function progItemParse(it) {
    if (!it || typeof it.id !== "string" || !ITEM_ID_RE.test(it.id) || !PROG_TIPOS[it.tipo]) return null;
    if (typeof it.hora !== "string" || !HORA_RE.test(it.hora)) return null;
    const data = typeof it.data === "string" && DATA_RE.test(it.data) ? it.data : null;
    const dias = !data && Array.isArray(it.dias) ? Array.from(new Set(it.dias.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort() : null;
    if (!data && !(dias && dias.length)) return null;
    return {
      id: it.id,
      ativo: it.ativo !== false,
      tipo: it.tipo,
      alvo: str(it.alvo, 500), // lista: id da lista; spotify: id do atalho; áudio: id da música; anúncio: o texto
      nome: str(it.nome, PROG_NOME_MAX) || null,
      hora: it.hora,
      dias,
      data,
      embaralhar: it.embaralhar === true,
      voz: VOICES.includes(it.voz) ? it.voz : null,
      motor: ENGINES.includes(it.motor) ? it.motor : null,
      velocidade: isNum(it.velocidade) ? clamp(Math.round(it.velocidade), -50, 50) : null,
      rotulo: str(it.rotulo, 120) || "Horário",
      alvoNome: typeof it.alvo_nome === "string" && it.alvo_nome ? it.alvo_nome.slice(0, 200) : null,
      alvoOk: it.alvo_ok === true ? true : it.alvo_ok === false ? false : null,
      alvoMotivo: typeof it.alvo_motivo === "string" && /^[a-z_]{1,30}$/.test(it.alvo_motivo) ? it.alvo_motivo : null,
      proxima: typeof it.proxima === "string" && ISO_RE.test(it.proxima) ? it.proxima : null,
      remoto: it.origem === "remoto", // criado/alterado por um aparelho remoto (o servidor decide; nunca é enviado de volta)
      criadoPor: it.criado_por === "remoto" ? "remoto" : "local", // v2.7.1 (só leitura; nunca vai no POST)
      alteradoEm: isNum(it.alterado_em) && it.alterado_em > 0 ? it.alterado_em : null, // epoch em segundos
      autorNome: autorNomeLido(it.autor_nome), // v2.8 (P1): só leitura; progPayloadItem nunca o envia
    };
  }

  function progParse(d) {
    if (!d || d.ok !== true || !Number.isInteger(d.versao) || !Array.isArray(d.itens)) return null;
    const a = d.agora && typeof d.agora === "object" ? d.agora : null;
    const agora = a && typeof a.hora === "string" && HORA_RE.test(a.hora) && typeof a.data === "string" && DATA_RE.test(a.data) && typeof a.iso === "string" && ISO_RE.test(a.iso)
      ? { hora: a.hora, data: a.data, iso: a.iso } : null;
    const lim = d.limites && typeof d.limites === "object" ? d.limites : {};
    const formatos = Array.isArray(lim.formatos_audio) ? lim.formatos_audio.filter((f) => typeof f === "string" && /^[a-z0-9]{2,5}$/.test(f)).slice(0, 12) : [];
    const limites = { itens: posInt(lim.itens, 100), audioMaxS: posInt(lim.audio_max_s, 600), audioDiaMaxS: posInt(lim.audio_dia_max_s, 3600), formatos: formatos.length ? formatos : ["flac", "mp3", "ogg", "wav"] };
    const itens = [];
    for (const raw of d.itens.slice(0, 100)) {
      const it = progItemParse(raw);
      if (it) itens.push(it);
    }
    const proximas = [];
    for (const p of Array.isArray(d.proximas) ? d.proximas.slice(0, 10) : []) {
      if (!p || typeof p.id !== "string" || typeof p.quando !== "string" || !ISO_RE.test(p.quando) || !PROG_TIPOS[p.tipo]) continue;
      proximas.push({ id: p.id, quando: p.quando, em_s: isNum(p.em_s) ? p.em_s : null, tipo: p.tipo, rotulo: str(p.rotulo, 120) || "Horário", hora: typeof p.hora === "string" && HORA_RE.test(p.hora) ? p.hora : p.quando.slice(11, 16) });
    }
    const historico = [];
    for (const h of Array.isArray(d.historico) ? d.historico.slice(0, 50) : []) {
      if (!h || typeof h.quando !== "string" || !ISO_RE.test(h.quando) || !PROG_STATUS[h.status]) continue;
      historico.push({
        quando: h.quando,
        id: typeof h.id === "string" ? h.id.slice(0, 12) : "",
        nome: str(h.nome, 120),
        tipo: PROG_TIPOS[h.tipo] ? h.tipo : "audio",
        hora: typeof h.hora === "string" && HORA_RE.test(h.hora) ? h.hora : "",
        origem: h.origem === "manual" ? "manual" : "agendado",
        status: h.status,
        motivo: typeof h.motivo === "string" && /^[a-z_]{1,30}$/.test(h.motivo) ? h.motivo : "",
        texto: str(h.texto, 200),
        interrompido: h.interrompido === true,
        aviso: str(h.aviso, 240),
      });
    }
    const t = d.tocando && typeof d.tocando === "object" ? d.tocando : null;
    const tocando = t && typeof t.id === "string"
      ? { id: t.id.slice(0, 12), nome: str(t.nome, 120), tipo: PROG_TIPOS[t.tipo] ? t.tipo : "audio", origem: t.origem === "manual" ? "manual" : "agendado", interrompivel: t.interrompivel !== false }
      : null;
    return {
      versao: d.versao, agora, limites, itens, proximas, historico, tocando,
      tocadorVivo: d.tocador_vivo === true ? true : d.tocador_vivo === false ? false : null,
      acervoPronto: d.acervo_pronto !== false,
    };
  }

  function progApplyDoc(doc, force) {
    // Resposta de gravação / recarga após 409 (force): vale e invalida qualquer GET que ainda esteja em voo.
    // Não comparamos "versao": se o servidor recomeçar a contar (programacao.json apagado), o painel continua atualizando.
    if (force) prog.seq++;
    prog.versao = doc.versao;
    prog.agora = doc.agora;
    prog.limites = doc.limites;
    prog.itens = doc.itens.slice().sort((a, b) => (a.hora < b.hora ? -1 : a.hora > b.hora ? 1 : 0));
    prog.proximas = doc.proximas;
    prog.historico = doc.historico;
    prog.tocando = doc.tocando;
    prog.tocadorVivo = doc.tocadorVivo;
    prog.acervoPronto = doc.acervoPronto;
    prog.loaded = true;
    prog.failed = false;
  }

  async function progPoll() {
    if (prog.loading || prog.saving) return;
    prog.loading = true;
    const mine = ++prog.seq;
    try {
      const r = await getJSON("/api/programacao", { timeout: 8000 });
      const doc = r.ok ? progParse(r.data) : null;
      if (!doc) throw new Error("resposta inválida");
      if (!prog.saving && mine === prog.seq) progApplyDoc(doc, false);
    } catch (e) {
      if (e && e.name === "AuthLockedError") return;
      if (!prog.loaded) prog.failed = true;
    } finally {
      prog.loading = false;
      progRender();
    }
  }

  // ---- Textos ----
  const emIso = (iso) => new Date(iso).getTime(); // ISO "ingênuo" (sem fuso): tudo no relógio local, a diferença é a mesma

  function diaRotulo(iso) {
    const d = isoToDate(iso);
    if (prog.agora) {
      const diff = Math.round((d.getTime() - isoToDate(prog.agora.data).getTime()) / 86400000);
      if (diff === 0) return "hoje";
      if (diff === 1) return "amanhã";
      if (diff === -1) return "ontem";
    }
    return DIAS_CURTO[d.getDay()] + " " + iso.slice(8, 10) + "/" + iso.slice(5, 7);
  }

  function emTexto(s) {
    if (!isNum(s) || s < 0) return "";
    if (s < 60) return "em instantes";
    const m = Math.round(s / 60);
    if (m < 60) return "em " + m + " min";
    const h = Math.floor(m / 60);
    const r = m % 60;
    return h < 24 ? "em " + h + " h" + (r ? " " + r + " min" : "") : "";
  }

  function diasResumo(dias) {
    const k = dias.join(",");
    if (k === "0,1,2,3,4,5,6") return "Todos os dias";
    if (k === "1,2,3,4,5") return "Dias úteis (seg a sex)";
    if (k === "0,6") return "Fim de semana";
    const nomes = dias.map((d) => DIAS_CURTO[d]);
    return upFirst(nomes.length > 1 ? nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1] : nomes[0]);
  }
  const repResumo = (it) => (it.data ? "Só em " + brDate(it.data) + " (" + DIAS_CURTO[isoToDate(it.data).getDay()] + ")" : diasResumo(it.dias));

  /** [frase curta, o que fazer] de um motivo do histórico; cai na frase do servidor se o motivo for novo. */
  function motivoTexto(h) {
    const m = PROG_MOTIVO[h.motivo];
    if (m) return m;
    return [h.texto ? h.texto.replace(/[.]+$/, "") : "houve um problema", ""];
  }

  // ---- Avisos ----
  function progAlertList() {
    const out = [];
    const t = prog.tocando;
    if (t) {
      const tipo = PROG_TIPOS[t.tipo];
      out.push({
        key: "t:" + t.id + ":" + (t.interrompivel ? "1" : "0"), kind: "live", icon: tipo.icon,
        title: "Tocando agora: " + (t.nome || tipo.label),
        text: t.interrompivel
          ? "A música de fundo continua de onde parou quando terminar."
          : "Esta voz não pode ser interrompida; termina em instantes.",
        acts: t.interrompivel ? [{ act: "stop", label: "Parar", cls: "btn btn--stop btn--sm", icon: "stop" }] : [],
      });
    }
    // problemas recentes (não tocou, perdido, erro ou a música que não voltou), no máximo 2, dispensáveis
    const problemas = [];
    const agoraMs = prog.agora ? emIso(prog.agora.iso) : Date.now();
    const vistos = new Set();
    for (const h of prog.historico) {
      if (problemas.length >= 2) break;
      const problema = h.status !== "ok" || !!h.aviso;
      const idade = agoraMs - emIso(h.quando);
      const key = h.quando + "|" + h.id;
      if (!problema || idade > PROG_PROBLEMA_JANELA_MS || prog.dismissed.has(key)) continue;
      const dup = h.id + "|" + h.motivo + "|" + h.status;
      if (vistos.has(dup)) continue;
      vistos.add(dup);
      const tipo = PROG_TIPOS[h.tipo];
      const nome = h.nome || tipo.label;
      let title;
      let text;
      if (h.status === "ok") {
        title = "“" + truncate(nome, 40) + "” tocou, mas houve um problema";
        text = h.aviso;
      } else {
        const m = motivoTexto(h);
        title = (h.status === "perdido" ? tipo.label + " perdeu o horário: " : tipo.label + " não tocou: ") + m[0];
        text = "“" + truncate(nome, 40) + "”" + (h.hora ? ", marcado para " + h.hora : "") + ". " + (m[1] || "") + (h.aviso ? " " + h.aviso : "");
      }
      const acts = [{ act: "dismiss", label: "Entendi", cls: "btn btn--text btn--sm" }];
      if (h.motivo === "tocador_fechado" && !isRemote()) acts.unshift({ act: "usehere", label: "Usar este computador", cls: "btn btn--text btn--sm" });
      problemas.push({ key: "h:" + key, dismissKey: key, kind: "warn", icon: "alert", title, text: text.trim(), motivo: h.motivo, acts });
    }
    // "Tocador fechado" como estado: some quando o aviso do que aconteceu já diz a mesma coisa
    if (prog.tocadorVivo === false && prog.itens.some((i) => i.ativo && i.tipo === "lista") && !problemas.some((p) => p.motivo === "tocador_fechado")) {
      out.push({
        key: "tocador", kind: "warn", icon: "alert", title: "Tocador da loja fechado",
        text: "Há listas marcadas, mas nenhuma aba do Tocador da loja está aberta. Abra o Proclamare no computador das caixas e escolha “Tocador da loja”: sem isso as listas não tocam.",
        acts: isRemote() ? [] : [{ act: "usehere", label: "Usar este computador", cls: "btn btn--text btn--sm" }],
      });
    }
    out.push(...problemas);
    return out;
  }

  function makeAlert(a) {
    const box = mk("div", "palert palert--" + a.kind);
    box.dataset.key = a.key;
    const ico = mk("span", "palert__icon");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(makeIcon(a.icon));
    const body = mk("div", "palert__body");
    body.append(mk("p", "palert__title", a.title), mk("p", "palert__text", a.text));
    box.append(ico, body);
    if (a.acts.length) {
      const acts = mk("div", "palert__acts");
      for (const x of a.acts) {
        const b = mkBtn(x.cls, x.act, x.icon || "", "", x.label);
        if (a.dismissKey) b.dataset.dismiss = a.dismissKey;
        acts.appendChild(b);
      }
      box.appendChild(acts);
    }
    return box;
  }

  function progRenderAlerts(alerts) {
    const sig = JSON.stringify(alerts.map((a) => [a.key, a.title, a.text]));
    if (sig === prog.sig.alerts) return;
    prog.sig.alerts = sig;
    const active = document.activeElement;
    const focusAct = active && progAlerts.contains(active) ? active.dataset.act : null;
    progAlerts.replaceChildren(...alerts.map(makeAlert));
    if (focusAct) {
      const again = progAlerts.querySelector('[data-act="' + focusAct + '"]');
      if (again) again.focus({ preventScroll: true });
    }
  }

  // ---- Próximos horários ----
  function progRenderNext() {
    const list = prog.proximas.slice(0, 3);
    const sig = JSON.stringify(list.map((p) => [p.id, p.quando, p.rotulo, emTexto(p.em_s)])) + (prog.agora ? prog.agora.data : "");
    if (sig === prog.sig.next) return;
    prog.sig.next = sig;
    progNext.hidden = list.length === 0;
    progNextList.replaceChildren(...list.map((p) => {
      const li = mk("li", "pnext");
      const ico = mk("span", "pnext__ico");
      ico.setAttribute("aria-hidden", "true");
      ico.appendChild(makeIcon(PROG_TIPOS[p.tipo].icon));
      const em = emTexto(p.em_s);
      li.append(ico, mk("span", "pnext__time", p.hora), mk("span", "pnext__name", p.rotulo), mk("span", "pnext__when", diaRotulo(p.quando) + (em ? ", " + em : "")));
      return li;
    }));
  }

  // ---- Lista de horários ----
  function makeProgRow(it) {
    const li = mk("li", "prow prow--" + it.tipo + " is-new");
    li.addEventListener("animationend", () => li.classList.remove("is-new"), { once: true });
    const ico = mk("span", "prow__ico");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(makeIcon(PROG_TIPOS[it.tipo].icon));
    const title = mk("span", "prow__title");
    const hora = mk("span", "prow__hora");
    const rep = mk("span", "prow__rep");
    const when = mk("span", "prow__when");
    when.append(hora, rep);
    const days = mk("span", "prow__days");
    days.setAttribute("aria-hidden", "true");
    const chips = DIAS_LETRA.map((l) => mk("span", "dchip", l));
    days.append(...chips);
    const sub = mk("span", "prow__sub");
    const badges = mk("span", "prow__badges");
    const autor = mk("span", "autor prow__autor"); // v2.8 (P1): "Por <nome>" (modo contas)
    autor.hidden = true;
    const main = mk("div", "prow__main");
    main.append(title, when, days, sub, autor, badges);

    const sw = mk("label", "switch prow__sw");
    const inp = mk("input", "switch__input");
    inp.type = "checkbox";
    inp.setAttribute("role", "switch");
    inp.dataset.act = "toggle";
    const track = mk("span", "switch__track");
    track.setAttribute("aria-hidden", "true");
    track.appendChild(mk("span", "switch__thumb"));
    const swText = mk("span", "sr-only");
    sw.append(inp, track, swText);

    const acts = mk("div", "prow__acts");
    const test = mkBtn("btn btn--ghost btn--sm btn--test", "test", "play", "", "Tocar agora");
    const edit = mkBtn("btn btn--icon", "edit", "edit");
    const rm = mkBtn("btn btn--icon prow__rm", "remove", "trash");
    rm.appendChild(mk("span", "prow__rm-t", "Remover?"));
    acts.append(test, edit, rm);

    li.append(ico, main, sw, acts);
    li._p = { ico, title, hora, rep, days, chips, sub, autor, badges, inp, swText, test, edit, rm, badgeSig: "" };
    return li;
  }

  function progBadges(it) {
    const out = [[PROG_TIPOS[it.tipo].label, ""]];
    if (it.tipo === "lista" && it.embaralhar) out.push(["Embaralhada", ""]);
    if (!it.ativo) out.push(["Desativado", "badge--warn"]);
    if (it.alvoOk === false) {
      if (it.tipo === "lista") out.push(["Lista apagada", "badge--bad"]);
      else if (it.tipo === "spotify") out.push([it.alvoMotivo === "atalho_inexistente" || !it.alvoMotivo ? "Playlist apagada" : "Playlist indisponível", "badge--bad"]);
      else if (it.alvoMotivo === "audio_longo") out.push(["Áudio passa de 10 min", "badge--bad"]);
      else if (it.alvoNome) out.push(["Formato não toca em horário", "badge--bad"]);
      else out.push(["Música não está na pasta", "badge--bad"]);
    }
    if (it.data && it.ativo && !it.proxima && prog.agora) out.push(["Já passou", ""]);
    // modo PIN: o selo de sempre; modo contas (v2.8, P1): no lugar dele, a linha "Por <nome>"
    if (it.remoto && !auth.modoContas) out.push([it.criadoPor === "remoto" ? "Criado pelo celular" : "Alterado pelo celular", ""]);
    return out;
  }

  function updateProgRow(li, it) {
    const r = li._p;
    li.classList.toggle("is-off", !it.ativo);
    li.classList.toggle("is-playing", !!prog.tocando && prog.tocando.id === it.id);
    setText(r.title, it.rotulo);
    setText(r.hora, it.hora);
    setText(r.rep, repResumo(it));
    r.days.hidden = !!it.data;
    r.chips.forEach((c, i) => c.classList.toggle("is-on", !!it.dias && it.dias.includes(i)));
    let sub = "";
    if (it.tipo === "anuncio") sub = "“" + truncate(it.alvo, 110) + "”";
    else if (it.alvoNome && it.alvoNome !== it.rotulo) sub = (it.tipo === "lista" ? "Lista: " : it.tipo === "spotify" ? "Playlist: " : "Áudio: ") + it.alvoNome;
    setText(r.sub, sub);
    r.sub.hidden = !sub;
    pintarAutor(r.autor, it.autorNome);
    const bsig = JSON.stringify(progBadges(it));
    if (bsig !== r.badgeSig) {
      r.badgeSig = bsig;
      r.badges.replaceChildren(...progBadges(it).map(([t, c]) => mk("span", "badge " + c, t)));
    }
    if (r.inp.checked !== it.ativo) r.inp.checked = it.ativo;
    setText(r.swText, "Horário ativo: " + it.rotulo + ", " + it.hora);
    const label = PROG_TIPOS[it.tipo].label + " das " + it.hora + ", " + it.rotulo;
    r.test.setAttribute("aria-label", "Tocar agora: " + label);
    r.edit.setAttribute("aria-label", "Editar o horário: " + label);
    r.edit.title = "Editar";
    if (!r.rm.classList.contains("is-confirm")) {
      r.rm.setAttribute("aria-label", "Remover o horário: " + label);
      r.rm.title = "Remover";
    }
    const busy = prog.busyId === it.id;
    r.test.setAttribute("aria-disabled", String(busy));
    r.test.classList.toggle("is-loading", busy);
  }

  function progRenderList() {
    const sig = prog.busyId + "|" + (prog.tocando ? prog.tocando.id : "") + "|" + auth.modoContas + "|" + JSON.stringify(prog.itens);
    if (sig === prog.sig.list) return;
    prog.sig.list = sig;
    reconcileList(progList, prog.itens, (it) => it.id, makeProgRow, updateProgRow);
  }

  // ---- Histórico ----
  function makeHistRow(h) {
    const li = mk("li", "phist");
    const time = mk("span", "phist__time", h.quando.slice(11, 16));
    const dia = diaRotulo(h.quando);
    if (dia !== "hoje") time.appendChild(mk("span", "phist__day", dia));
    const main = mk("div", "phist__main");
    const title = mk("p", "phist__title");
    const st = PROG_STATUS[h.status];
    title.append(mk("span", "phist__name", h.nome || PROG_TIPOS[h.tipo].label), mk("span", "badge " + st[1], st[0]));
    if (h.origem === "manual") title.appendChild(mk("span", "badge", "Tocar agora"));
    main.appendChild(title);
    if (h.status === "ok" && h.interrompido) main.appendChild(mk("p", "phist__why", "Interrompido antes do fim."));
    else if (h.status !== "ok") {
      const m = motivoTexto(h);
      main.appendChild(mk("p", "phist__why", upFirst(m[0]) + "." + (m[1] ? " " + m[1] : "")));
    }
    if (h.aviso) main.appendChild(mk("p", "phist__aviso", h.aviso));
    li.append(time, main);
    return li;
  }

  function progRenderHist() {
    const list = prog.historico;
    progHist.hidden = list.length === 0;
    const sig = JSON.stringify(list.map((h) => [h.quando, h.id, h.status, h.motivo, h.aviso])) + (prog.agora ? prog.agora.data : "");
    if (sig === prog.sig.hist) return;
    prog.sig.hist = sig;
    setText(progHistCount, String(list.length));
    progHistList.replaceChildren(...list.map(makeHistRow));
  }

  // ---- Tudo junto ----
  function progRender() {
    const n = prog.itens.length;
    const ready = prog.loaded;
    progClockLine.hidden = !(ready && prog.agora);
    if (ready && prog.agora) setText(progClock, prog.agora.hora);
    progCount.hidden = !(ready && n > 0);
    setText(progCount, String(n));
    progStatus.hidden = ready || prog.failed;
    progFailed.hidden = !(prog.failed && !ready);
    progEmpty.hidden = !(ready && n === 0);
    const cheio = ready && n >= prog.limites.itens;
    btnProgNew.setAttribute("aria-disabled", String(cheio));
    btnProgNew.title = cheio ? "Você chegou ao limite de " + prog.limites.itens + " horários." : "";
    const alerts = ready ? progAlertList() : [];
    progRenderAlerts(alerts);
    progRenderNext();
    progRenderList();
    progRenderHist();
    // ponto na aba Horários (celular) quando algo toca ou há aviso e a aba não está à vista
    const live = !!prog.tocando;
    const warn = alerts.some((a) => a.kind === "warn");
    tabProgDot.hidden = !(live || warn) || progVisible();
    tabProgDot.classList.toggle("is-warn", !live);
    if (live) tabProg.setAttribute("aria-label", "Horários: algo está tocando agora");
    else if (warn) tabProg.setAttribute("aria-label", "Horários: há avisos");
    else tabProg.removeAttribute("aria-label");
  }

  function progReset() {
    Object.assign(prog, {
      loaded: false, failed: false, loading: false, saving: false, versao: -1, agora: null, seq: prog.seq + 1,
      itens: [], proximas: [], historico: [], tocando: null, tocadorVivo: null, busyId: "",
      sig: { alerts: "", next: "", list: "", hist: "" },
    });
    progAlerts.replaceChildren();
    progNextList.replaceChildren();
    progList.replaceChildren();
    progHistList.replaceChildren();
    progRender();
  }

  // ---- Gravar (a API substitui a lista INTEIRA, com a versão que o aparelho viu) ----
  function progPayloadItem(it) {
    const o = { ativo: it.ativo !== false, tipo: it.tipo, alvo: it.alvo, nome: it.nome || null, hora: it.hora };
    if (it.id) o.id = it.id;
    if (it.data) o.data = it.data;
    else o.dias = it.dias;
    if (it.tipo === "lista") o.embaralhar = !!it.embaralhar;
    if (it.tipo === "anuncio") {
      o.voz = vozAtual(it.voz) || "francisca";
      o.motor = it.motor || "auto";
      o.velocidade = isNum(it.velocidade) ? it.velocidade : 0;
    }
    return o;
  }

  /**
   * Aplica UMA mudança (`change(itens)` devolve a lista nova, sem mutar, ou null se o alvo sumiu).
   * Se outro aparelho gravou antes (409 versao_mudou), pega a lista atual e reaplica só esta mudança.
   */
  async function progApply(change) {
    prog.saving = true;
    try {
      let items = prog.itens;
      let versao = prog.versao;
      for (let tentativa = 0; tentativa < 2; tentativa++) {
        const next = change(items);
        if (!next) return { ok: false, gone: true };
        const r = await postJSON("/api/programacao", { versao, itens: next.map(progPayloadItem) }, { timeout: 15000 });
        const doc = r.ok ? progParse(r.data) : null;
        if (doc) {
          progApplyDoc(doc, true);
          return { ok: true };
        }
        if (tentativa === 0 && r.status === 409 && r.data.codigo === "versao_mudou") {
          const g = await getJSON("/api/programacao", { timeout: 8000 });
          const fresh = g.ok ? progParse(g.data) : null;
          if (!fresh) return { ok: false, status: r.status, data: r.data };
          progApplyDoc(fresh, true);
          items = prog.itens;
          versao = prog.versao;
          continue;
        }
        return { ok: false, status: r.status, data: r.data };
      }
      return { ok: false };
    } catch (e) {
      return { ok: false, error: e };
    } finally {
      prog.saving = false;
      progRender();
    }
  }

  function progErrText(res, fallback) {
    if (!res || res.error) return "Sem resposta do servidor.";
    const d = res.data || {};
    if (res.status === 409 && d.codigo === "versao_mudou") return "Outro aparelho mudou a programação. Atualizei a lista; tente de novo.";
    if (res.status === 413) return "Os textos dos anúncios ficaram grandes demais para enviar. Encurte alguns.";
    if (res.status === 429) return "Muitas alterações seguidas. Espere um minuto e tente de novo.";
    return typeof d.error === "string" && d.error ? d.error : fallback;
  }

  async function progToggle(it, on, inp) {
    it.ativo = on; // otimista: o interruptor já mudou; o servidor confirma (ou desfazemos)
    progRender();
    const res = await progApply((items) => (items.some((i) => i.id === it.id) ? items.map((i) => (i.id === it.id ? Object.assign({}, i, { ativo: on }) : i)) : null));
    if (res.ok) {
      toast(on ? "Horário ativado." : "Horário desativado.", "success", { duration: 2200 });
      return;
    }
    it.ativo = !on;
    if (inp) inp.checked = !on;
    progRender();
    toast(res.gone ? "Esse horário não existe mais." : progErrText(res, "Não foi possível mudar o horário."), "error");
    if (res.gone) scheduler.kick("prog");
  }

  async function progRemove(it, btn) {
    if (prog.busyId || btn.getAttribute("aria-disabled") === "true") return;
    if (!btn.classList.contains("is-confirm")) {
      btn.setAttribute("aria-label", "Confirmar: remover o horário " + it.rotulo + " das " + it.hora);
      arm(btn, () => { btn.setAttribute("aria-label", "Remover o horário: " + PROG_TIPOS[it.tipo].label + " das " + it.hora + ", " + it.rotulo); }, 4500);
      return;
    }
    disarm();
    btn.setAttribute("aria-disabled", "true");
    const res = await progApply((items) => (items.some((i) => i.id === it.id) ? items.filter((i) => i.id !== it.id) : null));
    btn.removeAttribute("aria-disabled");
    if (res.ok) toast("Horário removido.", "success", { duration: 2600 });
    else if (res.gone) { toast("Esse horário já tinha sido removido.", "info"); scheduler.kick("prog"); }
    else toast(progErrText(res, "Não foi possível remover o horário."), "error");
  }

  // ---- Tocar agora / Parar ----
  async function progTest(it, btn) {
    if (prog.busyId || btn.getAttribute("aria-disabled") === "true") return;
    const label = btn.querySelector("span");
    const original = label ? label.textContent : "";
    if (!btn.classList.contains("is-confirm")) {
      // vai interromper a música da loja: pede um 2º toque
      if (label) label.textContent = "Tocar mesmo?";
      arm(btn, () => { if (label) label.textContent = original; }, 4500);
      return;
    }
    disarm();
    prog.busyId = it.id;
    progRender();
    try {
      const r = await libPost("/api/programacao/" + it.id + "/testar", {});
      if (r && r.status === 202 && r.data.ok) {
        toast("Tocando agora: " + truncate(it.rotulo, 40), "success", { duration: 3000 });
        setTimeout(() => scheduler.kick("prog"), 500);
        setTimeout(() => scheduler.kick("prog"), 3000);
      } else if (r && r.status === 409 && r.data.codigo === "sem_tocador") {
        noTocadorToast(null);
      } else if (r && r.status === 404) {
        toast(libErr(r, "Esse horário não existe mais."), "warn");
        scheduler.kick("prog");
      } else {
        toast(libErr(r, r ? "Não foi possível tocar agora." : "Sem resposta do servidor."), r && (r.status === 409 || r.status === 429) ? "info" : "error", { duration: 7000 });
        scheduler.kick("prog");
      }
    } finally {
      prog.busyId = "";
      progRender();
    }
  }

  let progStopBusy = false;
  async function progStop(btn) {
    if (progStopBusy) return;
    progStopBusy = true;
    btn.setAttribute("aria-disabled", "true");
    try {
      const r = await libPost("/api/programacao/parar", {});
      if (r && r.ok && r.data.ok) {
        if (r.data.parando === false) toast(typeof r.data.aviso === "string" && r.data.aviso ? r.data.aviso : "Esta voz não pode ser interrompida.", "warn", { duration: 7000 });
        else toast("Parando…", "info", { duration: 2000 });
      } else if (r && r.status === 409) {
        toast("Já tinha terminado.", "info", { duration: 2400 });
      } else {
        toast(libErr(r, r ? "Não foi possível parar agora." : "Sem resposta do servidor."), "error");
      }
    } finally {
      progStopBusy = false;
      btn.removeAttribute("aria-disabled");
      setTimeout(() => scheduler.kick("prog"), 700);
    }
  }

  // ---- Eventos da lista e dos avisos ----
  progList.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button[data-act]") : null;
    if (!btn || !progList.contains(btn)) return;
    const li = btn.closest(".prow");
    const it = li ? prog.itens.find((x) => x.id === li.dataset.key) : null;
    if (!it) return;
    const act = btn.dataset.act;
    if (act !== "remove" && armed.btn && armed.btn !== btn) disarm();
    if (act === "test") progTest(it, btn);
    else if (act === "edit") openProgDialog(it, btn);
    else if (act === "remove") progRemove(it, btn);
  });
  progList.addEventListener("change", (e) => {
    const inp = e.target instanceof HTMLInputElement && e.target.dataset.act === "toggle" ? e.target : null;
    if (!inp) return;
    const li = inp.closest(".prow");
    const it = li ? prog.itens.find((x) => x.id === li.dataset.key) : null;
    if (it) progToggle(it, inp.checked, inp);
    else inp.checked = !inp.checked;
  });
  progAlerts.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button[data-act]") : null;
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === "stop") progStop(btn);
    else if (act === "usehere") {
      applyYoutubeMode("player", true);
      toast("Este computador agora é o Tocador da loja. Deixe esta aba aberta.", "success", { duration: 5000 });
      setTimeout(() => scheduler.kick("prog"), 1500);
    } else if (act === "dismiss" && btn.dataset.dismiss) {
      prog.dismissed.add(btn.dataset.dismiss);
      store.set(LS_PROG_OK, JSON.stringify(Array.from(prog.dismissed).slice(-60)));
      prog.sig.alerts = "";
      progRender();
    }
  });
  btnProgNew.addEventListener("click", () => {
    if (btnProgNew.getAttribute("aria-disabled") === "true") {
      toast("Você chegou ao limite de " + prog.limites.itens + " horários. Remova algum para criar outro.", "info");
      return;
    }
    openProgDialog(null, btnProgNew);
  });
  $("btn-prog-empty-new").addEventListener("click", (e) => openProgDialog(null, e.currentTarget));
  $("btn-prog-retry").addEventListener("click", () => { prog.failed = false; progRender(); scheduler.kick("prog"); });

  // ======================================================================
  // 16f. Programação: diálogo "Novo / Editar horário"
  // ======================================================================
  const progDialog = $("prog-dialog");
  const progForm = $("prog-form");
  const progDlgTitle = $("prog-dlg-title");
  const progTipoHint = $("prog-tipo-hint");
  const progAlvoAudio = $("prog-alvo-audio");
  const progAudioPicked = $("prog-audio-picked");
  const progAudioThumb = $("prog-audio-thumb");
  const progAudioTitle = $("prog-audio-title");
  const progAudioSub = $("prog-audio-sub");
  const btnProgAudioChange = $("btn-prog-audio-change");
  const progAudioFinder = $("prog-audio-finder");
  const progAudioQ = $("prog-audio-q");
  const progAudioNote = $("prog-audio-note");
  const progAudioResults = $("prog-audio-results");
  const progAlvoLista = $("prog-alvo-lista");
  const progListaSel = $("prog-lista-sel");
  const progListaHint = $("prog-lista-hint");
  const progEmbaralhar = $("prog-embaralhar");
  const progAlvoSpotify = $("prog-alvo-spotify");
  const progSpotifySel = $("prog-spotify-sel");
  const progSpotifyHint = $("prog-spotify-hint");
  const progAlvoAnuncio = $("prog-alvo-anuncio");
  const progTexto = $("prog-texto");
  const progTextoCount = $("prog-texto-count");
  const progMsgsBox = $("prog-msgs-box");
  const progMsgs = $("prog-msgs");
  const progVoz = $("prog-voz");
  const progMotor = $("prog-motor");
  const progVel = $("prog-vel");
  const progVelOut = $("prog-vel-out");
  const progNome = $("prog-nome");
  const progHora = $("prog-hora");
  const progRep = $("prog-rep");
  const progDias = $("prog-dias");
  const progDataBox = $("prog-data-box");
  const progData = $("prog-data");
  const progRepHint = $("prog-rep-hint");
  const progError = $("prog-error");
  const btnProgCancel = $("btn-prog-cancel");
  const btnProgSave = $("btn-prog-save");

  const TIPO_DICA = {
    audio: "Toca uma música ou áudio da sua biblioteca (mp3, ogg, wav ou flac, até 10 minutos). A música de fundo pausa e continua de onde parou.",
    lista: "Troca a música que está tocando pela lista escolhida.",
    anuncio: "Fala o texto nas caixas da loja. A música de fundo pausa e continua de onde parou.",
    spotify: "Toca uma playlist ou álbum que você salvou na área do Spotify, em Música.",
  };
  const REP_DIAS = { todos: [0, 1, 2, 3, 4, 5, 6], uteis: [1, 2, 3, 4, 5], fds: [0, 6] };

  const pf = { listaAlvo: "", spotifyAlvo: "", mode: "new", id: "", current: null, baseSig: "", busy: false, session: 0, audio: null, opener: null, ctrl: null, seq: 0, timer: 0, results: [], loading: false, failed: false, empty: false, preset: REP_DIAS.todos };
  const pfTipo = initGroup($("prog-tipo"), { role: "radio", onSelect: (t) => pfOnTipo(t) });
  const pfRep = bindChipRadio(progRep, (v) => pfOnRep(v));
  const pfGuard = bindDiscardGuard(progDialog, $("prog-confirm"), $("btn-prog-confirm-yes"), $("btn-prog-confirm-no"), () => progDialog.open && pfSig() !== pf.baseSig, () => pf.busy);

  const pfDaysChecked = () => Array.from(progDias.querySelectorAll('[aria-checked="true"]')).map((b) => Number(b.dataset.dia));
  function pfSetDays(days) {
    for (const b of progDias.querySelectorAll("[data-dia]")) b.setAttribute("aria-checked", String(days.includes(Number(b.dataset.dia))));
  }

  /** Tudo o que o formulário contém agora (também serve de "assinatura" para saber se foi alterado). */
  function pfRead() {
    return {
      tipo: pfTipo.value, audio: pf.audio ? pf.audio.id : "", lista: progListaSel.value, spotify: progSpotifySel.value, embaralhar: progEmbaralhar.checked,
      texto: progTexto.value, voz: progVoz.value, motor: progMotor.value, vel: Number(progVel.value),
      nome: progNome.value, hora: progHora.value, rep: pfRep.value, dias: pfDaysChecked(), data: progData.value,
    };
  }
  const pfSig = () => JSON.stringify(pfRead());

  function pfShowError(text, field) {
    progError.hidden = !text;
    setText(progError, text || "");
    for (const el of [progTexto, progNome, progHora, progData, progListaSel, progSpotifySel, progAudioQ]) el.removeAttribute("aria-invalid");
    if (text && field) {
      const el = { texto: progTexto, nome: progNome, hora: progHora, data: progData, lista: progListaSel, spotify: progSpotifySel, audio: progAudioQ }[field];
      if (el) el.setAttribute("aria-invalid", "true");
    }
  }

  function pfFocusField(field) {
    const el = { texto: progTexto, nome: progNome, hora: progHora, data: progData, lista: progListaSel, spotify: progSpotifySel }[field];
    if (field === "audio") (pf.audio ? btnProgAudioChange : progAudioQ).focus();
    else if (field === "dias") (progDias.querySelector("[data-dia]") || progRep).focus();
    else if (el) el.focus();
  }

  function pfSetBusy(on) {
    pf.busy = on;
    btnProgSave.classList.toggle("is-loading", on);
    for (const b of [btnProgSave, btnProgCancel]) {
      if (on) b.setAttribute("aria-disabled", "true");
      else b.removeAttribute("aria-disabled");
    }
  }

  // ---- Tipo ----
  function pfOnTipo(tipo) {
    progAlvoAudio.hidden = tipo !== "audio";
    progAlvoLista.hidden = tipo !== "lista";
    progAlvoSpotify.hidden = tipo !== "spotify";
    progAlvoAnuncio.hidden = tipo !== "anuncio";
    setText(progTipoHint, TIPO_DICA[tipo] || "");
    pfShowError("", "");
    if (tipo === "audio") { pfRenderAudio(); if (!pf.audio && !pf.results.length && !pf.loading) pfSearchAudio(); }
    else if (tipo === "lista") pfFillListas();
    else if (tipo === "spotify") { pfFillSpotify(); if (!sa.loaded) saPoll().then(() => { if (progDialog.open && pfTipo.value === "spotify") pfFillSpotify(); }); }
    else pfFillMsgs();
  }

  // ---- Áudio: escolher da biblioteca ----
  function audioProblem(t) {
    const f = (t.formato || "").toLowerCase();
    if (f && !prog.limites.formatos.includes(f)) return "." + f + " não toca em horário. Converta para mp3.";
    if (isNum(t.duracao_s) && t.duracao_s > prog.limites.audioMaxS) return "Passa de " + Math.floor(prog.limites.audioMaxS / 60) + " minutos.";
    return "";
  }

  function pfRenderAudio() {
    const a = pf.audio;
    progAudioPicked.hidden = !a;
    progAudioFinder.hidden = !!a;
    progAudioPicked.classList.toggle("is-warn", !!(a && a.warn));
    if (a) {
      setText(progAudioTitle, a.title);
      setText(progAudioSub, a.warn || a.sub);
      progAudioSub.hidden = !(a.warn || a.sub);
      setThumbArt(progAudioThumb, a.id && MUSIC_ID_RE.test(a.id) ? { file: a.id, capa: a.capa } : null);
    }
  }

  function pfRenderResults() {
    const rows = pf.results.map((t) => makePickRow(t, false, audioProblem(t)));
    progAudioResults.replaceChildren(...rows);
    let note = "";
    if (pf.loading && !pf.results.length) note = "Procurando…";
    else if (pf.failed) note = "Não consegui buscar as músicas agora.";
    else if (!pf.results.length) note = pf.empty ? "A biblioteca ainda está vazia. Coloque músicas na pasta ou envie pelo botão “Enviar músicas”." : "Nenhuma música encontrada.";
    else if (pf.total > pf.results.length) note = "Mostrando " + pf.results.length + " de " + pf.total + ". Digite para refinar a busca.";
    setText(progAudioNote, note);
    progAudioNote.hidden = !note;
  }

  async function pfSearchAudio() {
    if (pf.ctrl) pf.ctrl.abort();
    const ctrl = new AbortController();
    pf.ctrl = ctrl;
    const mine = ++pf.seq;
    pf.loading = true;
    pfRenderResults();
    try {
      const q = progAudioQ.value.trim();
      const page = await musicSearch({ q, ordem: q ? "titulo" : "recentes", offset: 0, limit: 30, signal: ctrl.signal });
      if (mine !== pf.seq) return;
      if (!page) throw new Error("resposta inválida");
      pf.results = page.items;
      pf.total = page.total;
      pf.empty = page.totalAcervo === 0;
      pf.failed = false;
    } catch (e) {
      if (mine !== pf.seq || (e && (e.name === "AbortError" || e.name === "AuthLockedError"))) return;
      pf.failed = true;
    } finally {
      if (mine === pf.seq) { pf.loading = false; pf.ctrl = null; pfRenderResults(); }
    }
  }

  progAudioQ.addEventListener("input", () => {
    clearTimeout(pf.timer);
    pf.timer = setTimeout(pfSearchAudio, 250);
  });
  progAudioQ.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // Enter na busca não salva o horário
    clearTimeout(pf.timer);
    pfSearchAudio();
  });
  progAudioResults.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("button.pick") : null;
    if (!b) return;
    const t = pf.results.find((x) => x.id === b.dataset.id);
    if (!t || b.getAttribute("aria-disabled") === "true") return;
    const sub = [libSub(t), t.formato ? t.formato.toUpperCase() : ""].filter(Boolean).join(" · ");
    pf.audio = { id: t.id, title: t.title || "Música", sub, capa: t.tem_capa, warn: "" };
    if (!progNome.value.trim()) progNome.placeholder = "ex.: " + truncate(pf.audio.title, 28);
    pfShowError("", "");
    pfRenderAudio();
    btnProgAudioChange.focus();
  });
  btnProgAudioChange.addEventListener("click", () => {
    pf.audio = null;
    pfRenderAudio();
    progAudioQ.focus();
    if (!pf.results.length && !pf.loading) pfSearchAudio();
  });

  // ---- Lista ----
  function pfFillListas() {
    const selected = pf.listaAlvo; // o alvo guardado (o <select> pode ainda não ter a opção enquanto as listas carregam)
    const frag = document.createDocumentFragment();
    const ph = mk("option", "", lists.items.length ? "Escolha uma lista…" : "Nenhuma lista criada");
    ph.value = "";
    frag.appendChild(ph);
    for (const l of lists.items) {
      const o = mk("option", "", l.nome + " (" + plural(l.total, "música", "músicas") + ")");
      o.value = l.id;
      frag.appendChild(o);
    }
    if (selected && LISTA_ID_RE.test(selected) && !lists.items.some((l) => l.id === selected)) {
      // ainda carregando: opção provisória com o mesmo valor (não perde a lista do horário); carregado e ausente = apagada
      const o = mk("option", "", lists.loaded ? "Lista apagada (escolha outra)" : "Carregando…");
      o.value = selected;
      frag.appendChild(o);
    }
    progListaSel.replaceChildren(frag);
    if (selected) progListaSel.value = selected;
    progListaSel.disabled = !lists.items.length && !selected;
    setText(progListaHint, lists.loaded && !lists.items.length
      ? "Você ainda não tem listas. Crie uma em Música → Minhas músicas → Nova lista."
      : "");
    progListaHint.hidden = !progListaHint.textContent;
  }

  // ---- Playlist do Spotify (v2.7) ----
  function pfFillSpotify() {
    const selected = pf.spotifyAlvo;
    const frag = document.createDocumentFragment();
    const ph = mk("option", "", sa.items.length ? "Escolha uma playlist…" : "Nenhuma playlist salva");
    ph.value = "";
    frag.appendChild(ph);
    for (const a of sa.items) {
      const o = mk("option", "", a.nome + " (" + (a.tipo === "album" ? "álbum" : "playlist") + ")");
      o.value = a.id;
      frag.appendChild(o);
    }
    if (selected && SA_ID_RE.test(selected) && !sa.items.some((a) => a.id === selected)) {
      const o = mk("option", "", sa.loaded ? "Playlist apagada (escolha outra)" : "Carregando…");
      o.value = selected;
      frag.appendChild(o);
    }
    progSpotifySel.replaceChildren(frag);
    if (selected) progSpotifySel.value = selected;
    progSpotifySel.disabled = !sa.items.length && !selected;
    let hint = "";
    if (sa.missing) hint = "Este Proclamare ainda não guarda playlists do Spotify. Atualize o programa no computador da loja.";
    else if (sa.loaded && !sa.items.length) hint = "Você ainda não salvou nenhuma playlist. Salve uma em Música → Spotify → Playlists salvas.";
    else if (sa.failed && !sa.loaded) hint = "Não consegui carregar as playlists salvas agora.";
    setText(progSpotifyHint, hint);
    progSpotifyHint.hidden = !hint;
  }

  // ---- Anúncio ----
  function pfFillMsgs() {
    const items = msgs.loaded ? msgs.items : [];
    progMsgsBox.hidden = items.length === 0;
    progMsgs.replaceChildren(...items.map(buildChip));
    if (!msgs.loaded) {
      fetchMessages().then((m) => { applyMessages(m); if (progDialog.open && pfTipo.value === "anuncio") pfFillMsgs(); }).catch(() => { /* sem mensagens prontas aqui */ });
    }
  }
  progMsgs.addEventListener("click", (e) => {
    const chip = e.target instanceof Element ? e.target.closest(".chip") : null;
    if (!chip) return;
    progTexto.value = (chip.dataset.msg || "").slice(0, MAX_CHARS);
    paintCounter(progTextoCount, progTexto.value.length, MAX_CHARS);
    pfShowError("", "");
    progTexto.focus();
  });
  progTexto.addEventListener("input", () => {
    paintCounter(progTextoCount, progTexto.value.length, MAX_CHARS);
    if (progTexto.getAttribute("aria-invalid")) pfShowError("", "");
  });
  progVel.addEventListener("input", () => {
    const v = Number(progVel.value);
    setText(progVelOut, (v > 0 ? "+" : "") + v + "%");
    paintRange(progVel, true);
  });

  // ---- Repetição ----
  function pfRepHint() {
    const rep = pfRep.value;
    const hora = progHora.value && HORA_RE.test(progHora.value) ? " às " + progHora.value : "";
    let t;
    if (rep === "data") {
      t = progData.value ? "Toca uma vez só, em " + brDate(progData.value) + hora + "." : "Toca uma vez só, na data que você escolher.";
    } else {
      const dias = rep === "dias" ? pfDaysChecked() : REP_DIAS[rep] || [];
      t = dias.length ? diasResumo(dias) + hora + "." : "Marque ao menos um dia.";
    }
    setText(progRepHint, t);
  }

  function pfOnRep(rep) {
    progDias.hidden = rep !== "dias";
    progDataBox.hidden = rep !== "data";
    if (rep === "dias") {
      if (!pfDaysChecked().length) pfSetDays(pf.preset);
    } else if (REP_DIAS[rep]) {
      pf.preset = REP_DIAS[rep];
    }
    if (rep === "data" && !progData.value && prog.agora) progData.value = prog.agora.data;
    pfRepHint();
  }
  progDias.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-dia]") : null;
    if (!b) return;
    b.setAttribute("aria-checked", String(b.getAttribute("aria-checked") !== "true"));
    pf.preset = pfDaysChecked();
    pfShowError("", "");
    pfRepHint();
  });
  progHora.addEventListener("input", () => { pfRepHint(); if (progHora.getAttribute("aria-invalid")) pfShowError("", ""); });
  progData.addEventListener("input", () => { pfRepHint(); if (progData.getAttribute("aria-invalid")) pfShowError("", ""); });
  progNome.addEventListener("input", () => { if (progNome.getAttribute("aria-invalid")) pfShowError("", ""); });
  progListaSel.addEventListener("change", () => { pf.listaAlvo = progListaSel.value; if (progListaSel.getAttribute("aria-invalid")) pfShowError("", ""); });
  progSpotifySel.addEventListener("change", () => { pf.spotifyAlvo = progSpotifySel.value; if (progSpotifySel.getAttribute("aria-invalid")) pfShowError("", ""); });

  // ---- Abrir ----
  function nextFullHour() {
    if (!prog.agora) return "";
    const h = (Number(prog.agora.hora.slice(0, 2)) + 1) % 24;
    return pad2(h) + ":00";
  }

  function openProgDialog(item, opener) {
    if (progDialog.open || authLocked || shuttingDown) return;
    pf.session++;
    pf.mode = item ? "edit" : "new";
    pf.id = item ? item.id : "";
    pf.current = item || null;
    pf.opener = opener || document.activeElement;
    pf.results = [];
    pf.total = 0;
    pf.failed = false;
    pf.empty = false;
    pf.preset = REP_DIAS.todos;
    setText(progDlgTitle, item ? "Editar horário" : "Novo horário");
    pf.listaAlvo = item && item.tipo === "lista" ? item.alvo : "";
    pf.spotifyAlvo = item && item.tipo === "spotify" ? item.alvo : "";
    pfShowError("", "");
    pfGuard.hide();
    pfSetBusy(false);
    const tipo = item ? item.tipo : "audio";

    // áudio
    progAudioQ.value = "";
    progNome.placeholder = "ex.: Ave Maria";
    pf.audio = null;
    if (item && tipo === "audio") {
      pf.audio = {
        id: item.alvo, title: item.alvoNome || "Música indisponível", sub: item.alvoNome ? "Escolhida neste horário" : "",
        capa: false, warn: item.alvoOk === false ? (item.alvoMotivo === "audio_longo" ? "Este áudio passa de 10 minutos e não toca em horário marcado. Escolha outro." : item.alvoNome ? "Este arquivo não toca em horário marcado. Escolha outro (mp3, ogg, wav ou flac)." : "Esta música não está mais na pasta. Escolha outra.") : "",
      };
    }
    // lista
    progEmbaralhar.checked = !!(item && item.embaralhar);
    // anúncio
    progTexto.value = item && tipo === "anuncio" ? item.alvo : "";
    paintCounter(progTextoCount, progTexto.value.length, MAX_CHARS);
    // padrões vêm da voz da loja (v2.8)
    const vozItem = item && item.voz ? vozAtual(item.voz) : VOICES.includes(voz.voz) ? voz.voz : "francisca";
    const motor = item && item.motor ? item.motor : ENGINES.includes(voz.motor) ? voz.motor : "auto";
    const vel = item && isNum(item.velocidade) ? item.velocidade : voz.velocidade;
    progVoz.value = vozItem;
    progMotor.value = motor;
    progVel.value = String(vel);
    setText(progVelOut, (vel > 0 ? "+" : "") + vel + "%");
    paintRange(progVel, true);
    // nome, hora e repetição
    progNome.value = item && item.nome ? item.nome : "";
    progHora.value = item ? item.hora : nextFullHour();
    if (prog.agora) progData.min = prog.agora.data;
    progData.value = item && item.data ? item.data : "";
    let rep = "todos";
    if (item && item.data) rep = "data";
    else if (item) {
      const k = item.dias.join(",");
      rep = k === "0,1,2,3,4,5,6" ? "todos" : k === "1,2,3,4,5" ? "uteis" : k === "0,6" ? "fds" : "dias";
      if (rep === "dias") pfSetDays(item.dias);
      pf.preset = item.dias;
    }
    if (rep !== "dias") pfSetDays([]);
    pfRep.set(rep, true);
    progDias.hidden = rep !== "dias";
    progDataBox.hidden = rep !== "data";
    pfRepHint();

    pfTipo.set(tipo, true);
    pfOnTipo(tipo);
    if (!lists.loaded || tipo === "lista") listsPoll().then(() => { if (progDialog.open && pfTipo.value === "lista") pfFillListas(); });
    if (item && tipo === "lista") pfFillListas();
    if (item && tipo === "spotify") pfFillSpotify();
    pf.baseSig = pfSig();
    progDialog.showModal();
    if (!item) (pf.audio ? btnProgAudioChange : progAudioQ).focus({ preventScroll: true });
    else progHora.focus({ preventScroll: true });
  }

  // ---- Conferir e montar o item ----
  function pfBuild() {
    const v = pfRead();
    const fail = (error, field) => ({ error, field });
    let alvo = "";
    if (v.tipo === "audio") {
      if (!v.audio) return fail("Escolha a música ou o áudio que vai tocar.", "audio");
      alvo = v.audio;
    } else if (v.tipo === "lista") {
      if (!v.lista || !LISTA_ID_RE.test(v.lista)) return fail("Escolha a lista que vai tocar.", "lista");
      alvo = v.lista;
    } else if (v.tipo === "spotify") {
      if (!v.spotify || !SA_ID_RE.test(v.spotify)) return fail("Escolha a playlist do Spotify que vai tocar.", "spotify");
      alvo = v.spotify;
    } else {
      alvo = cleanMsgText(v.texto, true);
      if (!alvo) return fail("Escreva o texto que será falado.", "texto");
      if (alvo.length > MAX_CHARS) return fail("O texto pode ter até " + MAX_CHARS + " caracteres.", "texto");
    }
    const nome = cleanMsgText(v.nome, false);
    if (nome.length > PROG_NOME_MAX) return fail("O nome pode ter até " + PROG_NOME_MAX + " caracteres.", "nome");
    if (!HORA_RE.test(v.hora)) return fail("Informe a hora (por exemplo, 18:00).", "hora");
    let dias = null;
    let data = null;
    if (v.rep === "data") {
      if (!DATA_RE.test(v.data)) return fail("Escolha a data.", "data");
      const antes = pf.current && pf.current.data === v.data && pf.current.hora === v.hora;
      if (prog.agora && !antes) {
        if (v.data < prog.agora.data) return fail("Essa data já passou. Escolha hoje ou uma data futura.", "data");
        if (v.data === prog.agora.data && v.hora <= prog.agora.hora) return fail("Esse horário de hoje já passou (agora são " + prog.agora.hora + " no computador da loja). Escolha uma hora mais tarde ou outra data.", "hora");
      }
      data = v.data;
    } else {
      dias = v.rep === "dias" ? v.dias : REP_DIAS[v.rep];
      if (!dias || !dias.length) return fail("Marque ao menos um dia da semana.", "dias");
    }
    const item = { ativo: pf.current ? pf.current.ativo : true, tipo: v.tipo, alvo, nome: nome || null, hora: v.hora, dias, data, embaralhar: v.tipo === "lista" && v.embaralhar, voz: null, motor: null, velocidade: null };
    if (pf.current) item.id = pf.current.id;
    if (v.tipo === "anuncio") {
      item.voz = VOICES.includes(vozAtual(v.voz)) ? vozAtual(v.voz) : "francisca";
      item.motor = ENGINES.includes(v.motor) ? v.motor : "auto";
      item.velocidade = clamp(Math.round(v.vel / 5) * 5, -50, 50);
    }
    return { item };
  }

  /** Mensagem do servidor sem o "Horário N:" (o número da lista não quer dizer nada para quem edita um só). */
  const pfClean = (msg) => upFirst(String(msg).replace(/^Horário \d+:\s*/, ""));

  async function pfSave() {
    if (pf.busy) return;
    pfShowError("", "");
    const b = pfBuild();
    if (b.error) { pfShowError(b.error, b.field); pfFocusField(b.field); return; }
    const novo = b.item;
    pfSetBusy(true);
    try {
      const res = await progApply((items) => {
        if (pf.mode === "new") return items.concat(novo);
        return items.some((i) => i.id === novo.id) ? items.map((i) => (i.id === novo.id ? novo : i)) : null;
      });
      if (res.ok) {
        closeDialogAnimated(progDialog);
        toast(pf.mode === "new" ? "Horário criado." : "Horário salvo.", "success");
        return;
      }
      if (res.gone) { pfShowError("Este horário foi removido em outro aparelho. Feche e crie de novo, se quiser.", ""); scheduler.kick("prog"); return; }
      const d = res.data || {};
      if (res.status === 400 && typeof d.error === "string") {
        const campo = d.campo === "alvo" ? (novo.tipo === "audio" ? "audio" : novo.tipo === "lista" ? "lista" : novo.tipo === "spotify" ? "spotify" : "texto") : d.campo;
        pfShowError(pfClean(d.error), campo);
        pfFocusField(campo);
      } else if (res.status === 409 && d.codigo === "lendo_pasta") {
        pfShowError(typeof d.error === "string" ? d.error : "O Proclamare está lendo a pasta de músicas. Tente de novo em instantes.", "");
      } else {
        pfShowError(progErrText(res, "Não foi possível salvar o horário agora."), "");
      }
    } finally {
      pfSetBusy(false);
    }
  }

  progForm.addEventListener("submit", (e) => { e.preventDefault(); pfSave(); });
  btnProgCancel.addEventListener("click", pfGuard.request);
  progDialog.addEventListener("close", () => {
    pf.session++;
    if (pf.ctrl) { pf.ctrl.abort(); pf.ctrl = null; }
    clearTimeout(pf.timer);
    pf.results = [];
    pf.audio = null;
    progSpotifySel.replaceChildren();
    progTexto.value = ""; // não deixa texto de anúncio parado no DOM
    progAudioResults.replaceChildren();
    progMsgs.replaceChildren();
    pfGuard.hide();
    pfSetBusy(false);
    if (!shuttingDown && !authLocked && pf.opener && pf.opener.isConnected) pf.opener.focus({ preventScroll: true });
    pf.opener = null;
  });

  /** A porta de PIN fechou ou o Proclamare foi desligado: nada continua falando com o servidor. */
  function listsProgStopAll() {
    disarm();
    for (const d of [listDialog, progDialog, addlistDialog, sqDialog, atalhoDialog]) if (d.open) d.close();
    if (lpick.ctrl) { lpick.ctrl.abort(); lpick.ctrl = null; }
    if (pf.ctrl) { pf.ctrl.abort(); pf.ctrl = null; }
    clearTimeout(lpick.timer);
    clearTimeout(pf.timer);
    listsReset();
    progReset();
    saReset();
  }

  // ======================================================================
  // 16g. Playlists salvas do Spotify (contrato v2.7): "atalhos" de playlist/álbum
  // ======================================================================
  // GET/POST /api/spotify/atalhos, POST /api/spotify/atalhos/<id> (e /apagar, /tocar) e
  // GET /api/spotify/atual-contexto. Nomes e links são dados externos: só entram no DOM por textContent.
  // O link é validado de leve aqui (só para explicar cedo); quem decide é o servidor.
  const SA_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  const SA_NOME_MAX = 40;
  const SA_MAX_PADRAO = 30;
  const SA_POLL_MS = 20000;
  // como o servidor: host open.spotify.com, intl-xx ou intl-xxx, tipo sem diferenciar maiúsculas, id de 22 caracteres COM maiúsculas/minúsculas
  const SA_LINK_HTTPS_RE = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2,3}(?:-[a-z]{2,4})?\/)?([A-Za-z]{3,10})\/([A-Za-z0-9]{22})(?:[/?#].*)?$/;
  const SA_LINK_URI_RE = /^spotify:([A-Za-z]{3,10}):([A-Za-z0-9]{22})$/;

  /** Interpreta o que o usuário colou: {tipo:"playlist"|"album", sid} ou {error}. */
  function saLinkInfo(raw) {
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text) return { error: "Cole o link da playlist ou do álbum do Spotify." };
    if (text.length > 300 || /[\u0000- \u007f]/.test(text)) return { error: "Link inválido. Cole só o endereço da playlist, sem espaços." };
    if (/^https?:\/\/spotify\.link\//i.test(text) || /^https?:\/\/spotify\.app\.link\//i.test(text)) {
      return { error: "Esse é um link curto. Abra-o no navegador e copie o endereço da página (começa com https://open.spotify.com)." };
    }
    const m = SA_LINK_HTTPS_RE.exec(text) || SA_LINK_URI_RE.exec(text);
    if (!m) return { error: "Não reconheci o link. Ele deve começar com https://open.spotify.com/playlist/ ou /album/." };
    const kind = m[1].toLowerCase();
    if (kind !== "playlist" && kind !== "album") {
      return { error: kind === "track" ? "Esse link é de uma música. Cole o link de uma playlist ou de um álbum." : "Esse link não é de playlist nem de álbum. Cole o link de uma playlist ou de um álbum." };
    }
    return { tipo: kind, sid: m[2] };
  }

  const tileAtalhos = $("tile-atalhos");
  const atalhosCount = $("atalhos-count");
  const btnAtalhoNew = $("btn-atalho-new");
  const atalhosCtx = $("atalhos-ctx");
  const atalhosCtxText = $("atalhos-ctx-text");
  const btnAtalhoCtx = $("btn-atalho-ctx");
  const atalhosEmpty = $("atalhos-empty");
  const atalhosNote = $("atalhos-note");
  const atalhosGrid = $("atalhos-grid");

  const sa = {
    loaded: false, failed: false, missing: false, loading: false,
    versao: -1, limites: { atalhos: SA_MAX_PADRAO, nome: SA_NOME_MAX },
    items: [], busyId: "", sig: "", ctx: null, ctxSig: "",
  };

  function saParse(d) {
    if (!d || d.ok !== true || !Array.isArray(d.atalhos)) return null;
    const lim = d.limites && typeof d.limites === "object" ? d.limites : {};
    const limites = { atalhos: posInt(lim.atalhos, SA_MAX_PADRAO), nome: Math.min(posInt(lim.nome, SA_NOME_MAX), 80) };
    const items = [];
    for (const a of d.atalhos.slice(0, 100)) {
      if (!a || typeof a.id !== "string" || !SA_ID_RE.test(a.id) || typeof a.nome !== "string") continue;
      const info = typeof a.url === "string" ? saLinkInfo(a.url) : { error: "x" };
      items.push({
        id: a.id,
        nome: a.nome.slice(0, 80),
        tipo: a.tipo === "album" ? "album" : "playlist",
        versao: Number.isInteger(a.versao) ? a.versao : 1,
        url: info.error ? "" : a.url,
        sid: info.error ? "" : info.sid,
        autorNome: autorNomeLido(a.autor_nome), // v2.8 (P1): só leitura
      });
    }
    return { versao: Number.isInteger(d.versao) ? d.versao : 0, limites, items };
  }

  /** GET /api/spotify/atalhos e aplica. Devolve true se leu. */
  async function saFetch() {
    try {
      const r = await getJSON("/api/spotify/atalhos", { timeout: 8000 });
      if (r.status === 404 && !r.data.codigo) { // servidor sem a função (versão antiga): some o bloco, sem alarde
        Object.assign(sa, { missing: true, loaded: true, failed: false, items: [], versao: -1 });
        return false;
      }
      const p = r.ok ? saParse(r.data) : null;
      if (!p) throw new Error("resposta inválida");
      Object.assign(sa, { missing: false, loaded: true, failed: false, versao: p.versao, limites: p.limites, items: p.items });
      return true;
    } catch (e) {
      if (e && e.name === "AuthLockedError") return false;
      sa.failed = true;
      return false;
    }
  }

  let saInflight = null; // a carga em andamento (quem chama de novo espera a mesma)
  function saPoll() {
    if (sa.loading && saInflight) return saInflight;
    sa.loading = true;
    const run = (async () => {
      try { await saFetch(); } finally {
        sa.loading = false;
        if (saInflight === run) saInflight = null;
        saRender();
      }
    })();
    saInflight = run;
    return run;
  }

  /** GET /api/spotify/atual-contexto: o Spotify está tocando uma playlist/álbum? (erro e 404 = sem aviso) */
  async function saCtxPoll() {
    let ctx = null;
    try {
      const r = await getJSON("/api/spotify/atual-contexto", { timeout: 8000 });
      const d = r.ok ? r.data : null;
      if (d && d.ok === true && (d.uri_tipo === "playlist" || d.uri_tipo === "album") && typeof d.url === "string") {
        const info = saLinkInfo(d.url);
        if (!info.error && info.tipo === d.uri_tipo) ctx = { tipo: info.tipo, sid: info.sid, url: d.url, nome: typeof d.nome === "string" && d.nome.trim() ? d.nome.trim().slice(0, 120) : null };
      }
    } catch (e) {
      if (e && e.name === "AuthLockedError") return;
    }
    sa.ctx = ctx;
    saRender();
  }

  const saTask = async () => { await saPoll(); if (!sa.missing) await saCtxPoll(); };

  function makeAtalhoCard() {
    const li = mk("li", "lcard is-new");
    li.addEventListener("animationend", () => li.classList.remove("is-new"), { once: true });
    const ico = mk("span", "lcard__ico");
    ico.setAttribute("aria-hidden", "true");
    ico.appendChild(makeIcon("music"));
    const name = mk("span", "lcard__name");
    const sub = mk("span", "lcard__sub");
    const autor = mk("span", "autor lcard__autor"); // v2.8 (P1)
    autor.hidden = true;
    const text = mk("span", "lcard__text");
    text.append(name, sub, autor);
    const edit = mkBtn("btn btn--icon", "edit", "edit");
    const rm = mkBtn("btn btn--icon lcard__rm", "remove", "trash");
    rm.appendChild(mk("span", "lcard__rm-t", "Apagar?"));
    const tools = mk("div", "lcard__tools");
    tools.append(edit, rm);
    const top = mk("div", "lcard__top");
    top.append(ico, text, tools);
    const play = mkBtn("btn btn--primary btn--sm", "play", "play", "", "Tocar");
    const acts = mk("div", "lcard__acts");
    acts.append(play);
    li.append(top, acts);
    li._a = { name, sub, autor, play, edit, rm };
    return li;
  }

  function updateAtalhoCard(li, a) {
    const r = li._a;
    setText(r.name, a.nome);
    setText(r.sub, a.tipo === "album" ? "Álbum do Spotify" : "Playlist do Spotify");
    pintarAutor(r.autor, a.autorNome);
    const busy = !!sa.busyId;
    r.play.setAttribute("aria-disabled", String(busy));
    r.play.classList.toggle("is-loading", busy && sa.busyId === a.id);
    r.play.setAttribute("aria-label", "Tocar " + (a.tipo === "album" ? "o álbum " : "a playlist ") + a.nome);
    r.edit.setAttribute("aria-label", "Editar a playlist salva " + a.nome);
    r.edit.title = "Editar";
    if (!r.rm.classList.contains("is-confirm")) {
      r.rm.setAttribute("aria-label", "Apagar a playlist salva " + a.nome);
      r.rm.title = "Apagar";
    }
  }

  function saRender() {
    const show = !sa.missing && (sa.loaded || sa.failed);
    tileAtalhos.hidden = !show;
    if (!show) return;
    const n = sa.items.length;
    atalhosCount.hidden = n === 0;
    setText(atalhosCount, String(n));
    atalhosEmpty.hidden = !(sa.loaded && n === 0);
    const note = sa.failed && !sa.loaded ? "Não consegui carregar as playlists salvas agora." : "";
    atalhosNote.hidden = !note;
    setText(atalhosNote, note);
    const cheio = n >= sa.limites.atalhos;
    btnAtalhoNew.setAttribute("aria-disabled", String(cheio));
    btnAtalhoNew.title = cheio ? "Você já salvou " + sa.limites.atalhos + " playlists. Apague uma para salvar outra." : "";
    // "Salvar a playlist que está tocando": só se o Spotify toca uma playlist/álbum que ainda não está salva
    const ctx = sa.ctx && sa.loaded && !cheio && !sa.items.some((a) => a.sid === sa.ctx.sid) ? sa.ctx : null;
    const csig = ctx ? ctx.sid + "|" + (ctx.nome || "") : "";
    if (csig !== sa.ctxSig) {
      const was = atalhosCtx.hidden;
      sa.ctxSig = csig;
      atalhosCtx.hidden = !ctx;
      if (ctx) {
        const que = ctx.tipo === "album" ? "o álbum" : "a playlist";
        setText(atalhosCtxText, ctx.nome ? "Tocando agora " + que + " “" + truncate(ctx.nome, 60) + "”. Quer guardar para tocar com um toque?" : "O Spotify está tocando " + que + " que ainda não foi salv" + (ctx.tipo === "album" ? "o" : "a") + ". Quer guardar para tocar com um toque?");
        if (was) playEnter(atalhosCtx);
      }
    }
    const sig = sa.busyId + "|" + auth.modoContas + "|" + sa.items.map((a) => [a.id, a.nome, a.tipo, a.autorNome].join(",")).join(";");
    if (sig !== sa.sig) {
      sa.sig = sig;
      reconcileList(atalhosGrid, sa.items, (a) => a.id, makeAtalhoCard, updateAtalhoCard);
    }
  }

  function saReset() {
    Object.assign(sa, { loaded: false, failed: false, missing: false, loading: false, versao: -1, items: [], busyId: "", sig: "", ctx: null, ctxSig: "" });
    atalhosGrid.replaceChildren();
    atalhosCtx.hidden = true;
    tileAtalhos.hidden = true;
  }

  // ---- Tocar / Apagar ----
  async function saPlay(a, btn) {
    if (sa.busyId || btn.getAttribute("aria-disabled") === "true") return;
    sa.busyId = a.id;
    saRender();
    try {
      let r = null;
      try { r = await postJSON("/api/spotify/atalhos/" + a.id + "/tocar", {}, { timeout: 15000 }); } catch (e) { if (e && e.name === "AuthLockedError") return; }
      if (r && r.ok && r.data.ok) {
        noteSpotifyCommandOk();
        setSpotifyPlayingLocal(true);
        toast("Tocando: " + truncate(a.nome, 40), "success", { duration: 3200 });
        setTimeout(() => scheduler.kick("spotify-now"), 700);
        setTimeout(() => scheduler.kick("sp-atalhos"), 2500);
        if (r.data.tocador_pausado) scheduler.kick("yt-state"); // o Spotify assumiu: a música do Tocador da loja foi pausada
      } else if (r && r.status === 404 && r.data.codigo === "atalho_inexistente") {
        toast("Essa playlist salva não existe mais.", "warn");
        saPoll(); // tira o cartão
      } else if (r && r.status === 404) {
        toast("Este recurso não existe nesta versão do Proclamare. Atualize o programa no computador da loja.", "warn");
      } else if (r && r.data && typeof r.data.codigo === "string") {
        toastSpotifyFailure(r.data, "O Spotify não aceitou tocar essa playlist agora.");
      } else if (r && r.status === 429) {
        toast("Muitos pedidos seguidos. Espere um instante e toque de novo.", "info");
      } else {
        toast(libErr(r, r ? "Não foi possível tocar a playlist agora." : "Sem resposta do servidor."), "error");
      }
    } finally {
      sa.busyId = "";
      saRender();
    }
  }

  async function saRemove(a, btn) {
    if (sa.busyId || btn.getAttribute("aria-disabled") === "true") return;
    if (!btn.classList.contains("is-confirm")) {
      btn.setAttribute("aria-label", "Confirmar: apagar a playlist salva " + a.nome + ". A playlist continua no Spotify");
      arm(btn, () => { btn.setAttribute("aria-label", "Apagar a playlist salva " + a.nome); }, 4500);
      return;
    }
    disarm();
    btn.setAttribute("aria-disabled", "true");
    const r = await libPost("/api/spotify/atalhos/" + a.id + "/apagar", { versao: a.versao });
    btn.removeAttribute("aria-disabled");
    if (r && r.ok && r.data.ok) {
      sa.items = sa.items.filter((x) => x.id !== a.id);
      saRender();
      const usos = prog.itens.filter((i) => i.tipo === "spotify" && i.alvo === a.id).length;
      toast("Playlist apagada daqui. Ela continua no Spotify." + (usos ? " " + plural(usos, "horário usava", "horários usavam") + " esta playlist e ficou sem música." : ""), usos ? "warn" : "success", { duration: usos ? 8000 : 4200 });
      scheduler.kick("sp-atalhos");
      scheduler.kick("prog");
    } else if (r && r.status === 409 && r.data.codigo === "versao_mudou") {
      await saFetch();
      saRender();
      toast("Outro aparelho mexeu nessa playlist agora há pouco. Confira e apague de novo.", "warn");
    } else if (r && r.status === 404 && r.data.codigo === "atalho_inexistente") {
      sa.items = sa.items.filter((x) => x.id !== a.id);
      saRender();
      toast("Essa playlist salva não existe mais.", "info");
      saPoll();
    } else if (r && r.status === 404) {
      toast("Este recurso não existe nesta versão do Proclamare. Atualize o programa no computador da loja.", "warn");
    } else {
      toast(libErr(r, r ? "Não foi possível apagar a playlist salva." : "Sem resposta do servidor."), "error");
    }
  }

  atalhosGrid.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest("button[data-act]") : null;
    if (!btn || !atalhosGrid.contains(btn)) return;
    const li = btn.closest(".lcard");
    const a = li ? sa.items.find((x) => x.id === li.dataset.key) : null;
    if (!a) return;
    const act = btn.dataset.act;
    if (act !== "remove" && armed.btn && armed.btn !== btn) disarm();
    if (act === "play") saPlay(a, btn);
    else if (act === "edit") openAtalhoEditor(a, null, btn);
    else if (act === "remove") saRemove(a, btn);
  });

  // ---- Diálogo: salvar / editar ----
  const atalhoDialog = $("atalho-dialog");
  const atalhoForm = $("atalho-form");
  const atalhoTitle = $("atalho-title");
  const atalhoNome = $("atalho-nome");
  const atalhoNomeCount = $("atalho-nome-count");
  const atalhoNomeErro = $("atalho-nome-erro");
  const atalhoLink = $("atalho-link");
  const atalhoLinkErro = $("atalho-link-erro");
  const atalhoError = $("atalho-error");
  const btnAtalhoCancel = $("btn-atalho-cancel");
  const btnAtalhoSave = $("btn-atalho-save");
  const at = { mode: "new", id: "", versao: 0, base: "", busy: false, opener: null, nomeOrig: "", linkOrig: "" };
  const atSig = () => JSON.stringify([atalhoNome.value.trim(), atalhoLink.value.trim()]);
  const atGuard = bindDiscardGuard(atalhoDialog, $("atalho-confirm"), $("btn-atalho-confirm-yes"), $("btn-atalho-confirm-no"), () => atalhoDialog.open && atSig() !== at.base, () => at.busy);

  function atFieldError(el, box, text) {
    box.hidden = !text;
    setText(box, text || "");
    if (text) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
  }
  const atNameError = (t) => atFieldError(atalhoNome, atalhoNomeErro, t);
  const atLinkError = (t) => atFieldError(atalhoLink, atalhoLinkErro, t);
  function atShowError(text) {
    atalhoError.hidden = !text;
    setText(atalhoError, text || "");
  }
  function atSetBusy(on) {
    at.busy = on;
    btnAtalhoSave.classList.toggle("is-loading", on);
    for (const b of [btnAtalhoSave, btnAtalhoCancel]) {
      if (on) b.setAttribute("aria-disabled", "true");
      else b.removeAttribute("aria-disabled");
    }
  }

  /** `a` = atalho a editar (ou null = novo); `preset` = {nome, link} para pré-preencher um novo. */
  function openAtalhoEditor(a, preset, opener) {
    if (atalhoDialog.open || authLocked || shuttingDown) return;
    at.mode = a ? "edit" : "new";
    at.id = a ? a.id : "";
    at.versao = a ? a.versao : 0;
    at.opener = opener || document.activeElement;
    at.nomeOrig = a ? a.nome : "";
    at.linkOrig = a ? a.url : "";
    const max = sa.limites.nome;
    atalhoNome.maxLength = max;
    atalhoNome.value = a ? a.nome : preset && preset.nome ? preset.nome.slice(0, max) : "";
    atalhoLink.value = a ? a.url : preset && preset.link ? preset.link : "";
    paintCounter(atalhoNomeCount, atalhoNome.value.length, max);
    atNameError("");
    atLinkError("");
    atShowError("");
    atGuard.hide();
    atSetBusy(false);
    setText(atalhoTitle, a ? "Editar playlist salva" : "Salvar playlist do Spotify");
    at.base = atSig();
    atalhoDialog.showModal();
    // o que falta preencher ganha o foco
    (atalhoNome.value ? atalhoLink : atalhoNome).focus();
  }

  async function atSave() {
    if (at.busy) return;
    atShowError("");
    const max = sa.limites.nome;
    const nome = cleanMsgText(atalhoNome.value, false);
    const link = atalhoLink.value.trim();
    if (!nome) { atNameError("Dê um nome à playlist."); atalhoNome.focus(); return; }
    if (nome.length > max) { atNameError("O nome pode ter até " + max + " letras."); atalhoNome.focus(); return; }
    atNameError("");
    const info = saLinkInfo(link);
    if (info.error) { atLinkError(info.error); atalhoLink.focus(); return; }
    atLinkError("");
    const edit = at.mode === "edit";
    const body = { nome, link };
    if (edit) {
      // só manda o que mudou (e a versão que este aparelho viu)
      delete body.nome;
      delete body.link;
      if (nome !== at.nomeOrig) body.nome = nome;
      if (link !== at.linkOrig) body.link = link;
      if (!Object.keys(body).length) { closeDialogAnimated(atalhoDialog); return; }
      body.versao = at.versao;
    }
    atSetBusy(true);
    try {
      let r = null;
      for (let tentativa = 0; tentativa < 2; tentativa++) {
        r = await postJSON(edit ? "/api/spotify/atalhos/" + at.id : "/api/spotify/atalhos", body, { timeout: 15000 });
        if (edit && tentativa === 0 && r.status === 409 && r.data.codigo === "versao_mudou") {
          // outro aparelho gravou antes: pega a versão atual e reaplica só esta mudança
          await saFetch();
          const cur = sa.items.find((x) => x.id === at.id);
          if (!cur) { r = { ok: false, status: 404, data: { codigo: "atalho_inexistente" } }; break; }
          body.versao = cur.versao;
          continue;
        }
        break;
      }
      const d = r.data;
      if (r.ok && d.ok) {
        closeDialogAnimated(atalhoDialog);
        toast(edit ? "Playlist salva." : "Playlist salva. Agora é só tocar aqui ou marcar a hora em Horários.", "success", { duration: edit ? 3200 : 5200 });
        await saFetch();
        saRender();
        saCtxPoll();
        scheduler.kick("prog");
        return;
      }
      if (r.status === 400 && d.campo === "link") {
        atLinkError(typeof d.error === "string" && d.error ? d.error : "O link não é de uma playlist nem de um álbum do Spotify.");
        atalhoLink.focus();
      } else if (r.status === 400 && d.campo === "nome") {
        atNameError(typeof d.error === "string" && d.error ? d.error : "O nome é inválido.");
        atalhoNome.focus();
      } else if (r.status === 409 && d.codigo === "nome_repetido") {
        atNameError("Já existe uma playlist salva com esse nome.");
        atalhoNome.focus();
      } else if (r.status === 404 && d.codigo === "atalho_inexistente") {
        atShowError("Essa playlist salva não existe mais. Feche e salve de novo, se quiser.");
        saPoll();
      } else if (r.status === 404) {
        atShowError("Este recurso não existe nesta versão do Proclamare. Atualize o programa no computador da loja.");
      } else if (r.status === 429) {
        atShowError("Muitas alterações seguidas. Espere um minuto e tente de novo.");
      } else {
        atShowError(typeof d.error === "string" && d.error ? d.error : "Não foi possível salvar a playlist agora.");
      }
    } catch (err) {
      if (!err || err.name !== "AuthLockedError") atShowError("Sem conexão com o servidor. Tente de novo.");
    } finally {
      atSetBusy(false);
    }
  }

  atalhoForm.addEventListener("submit", (e) => { e.preventDefault(); atSave(); });
  btnAtalhoCancel.addEventListener("click", atGuard.request);
  atalhoNome.addEventListener("input", () => {
    paintCounter(atalhoNomeCount, atalhoNome.value.length, sa.limites.nome);
    if (!atalhoNomeErro.hidden) atNameError("");
    if (!atalhoError.hidden) atShowError("");
  });
  atalhoLink.addEventListener("input", () => {
    if (!atalhoLinkErro.hidden) atLinkError("");
    if (!atalhoError.hidden) atShowError("");
  });
  // colar um link com texto em volta (ex.: "Ouça X no Spotify https://open.spotify.com/...") deixa só o endereço
  atalhoLink.addEventListener("paste", (e) => {
    const t = e.clipboardData ? e.clipboardData.getData("text") : "";
    const m = /(https:\/\/open\.spotify\.com\/[^\s]+|spotify:(?:playlist|album|track):[A-Za-z0-9]+)/i.exec(t || "");
    if (!m || m[0] === t.trim()) return;
    e.preventDefault();
    atalhoLink.value = m[0].slice(0, 300);
    atalhoLink.dispatchEvent(new Event("input"));
  });
  atalhoDialog.addEventListener("close", () => {
    atGuard.hide();
    atSetBusy(false);
    atalhoNome.value = "";
    atalhoLink.value = "";
    if (!shuttingDown && !authLocked && at.opener && at.opener.isConnected) at.opener.focus({ preventScroll: true });
    at.opener = null;
  });

  btnAtalhoNew.addEventListener("click", () => {
    if (btnAtalhoNew.getAttribute("aria-disabled") === "true") {
      toast("Você já salvou " + sa.limites.atalhos + " playlists. Apague uma para salvar outra.", "info");
      return;
    }
    openAtalhoEditor(null, null, btnAtalhoNew);
  });
  btnAtalhoCtx.addEventListener("click", () => {
    if (!sa.ctx) return;
    openAtalhoEditor(null, { nome: sa.ctx.nome || "", link: sa.ctx.url }, btnAtalhoCtx);
  });

  // ======================================================================
  // 17. Configurações do Spotify (diálogo)
  // ======================================================================
  function showSettingsError(message) {
    settingsError.textContent = message;
    settingsError.hidden = !message;
  }

  /** Aviso (não é erro) no topo dos campos do Spotify: ex. "falta configurar antes de conectar". */
  function showSettingsWarn(message) {
    setText(settingsWarnText, message || "");
    settingsWarn.hidden = !message;
  }

  // ---- Client ID / Client Secret: 32 hexadecimais, com limpeza do que vem junto ao copiar ----
  const SP_CODE_FIELDS = [
    { input: settingsClientId, label: "Client ID", campo: "client_id" },
    { input: settingsClientSecret, label: "Client Secret", campo: "client_secret" },
  ];

  /** Tira espaços, quebras de linha, aspas (retas ou curvas) e caracteres invisíveis; põe em minúsculas. */
  function cleanSpotifyCode(value) {
    return String(value || "").replace(/[\s\u00a0\u200b-\u200f\u2028\u2029\u2060\ufeff"'`\u201c\u201d\u2018\u2019\u00ab\u00bb]/g, "").toLowerCase();
  }

  function markCodeInvalid(input, invalid) {
    if (invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  function clearCodeInvalid() {
    SP_CODE_FIELDS.forEach((f) => markCodeInvalid(f.input, false));
  }

  /** Mostra o erro de um dos dois códigos e leva o foco até ele. */
  function showCodeError(field) {
    markCodeInvalid(field.input, true);
    showSettingsError(field.label + ": " + SP_CODE_MSG);
    field.input.focus();
  }

  SP_CODE_FIELDS.forEach((field) => {
    const el = field.input;
    // ao colar/sair do campo, já mostra o valor limpo (o que será enviado)
    el.addEventListener("paste", () => setTimeout(() => { el.value = cleanSpotifyCode(el.value); }, 0));
    el.addEventListener("change", () => {
      el.value = cleanSpotifyCode(el.value);
      if (el.value && !SP_CODE_RE.test(el.value)) {
        markCodeInvalid(el, true);
        showSettingsError(field.label + ": " + SP_CODE_MSG);
      }
    });
    el.addEventListener("input", () => {
      if (el.getAttribute("aria-invalid") !== "true") return;
      markCodeInvalid(el, false);
      if (!SP_CODE_FIELDS.some((f) => f.input.getAttribute("aria-invalid") === "true")) showSettingsError("");
    });
  });

  function closeSettings() {
    if (!settingsDialog.open) return;
    if (prefersReducedMotion()) { settingsDialog.close(); return; }
    settingsDialog.classList.add("is-closing");
    setTimeout(() => {
      settingsDialog.classList.remove("is-closing");
      if (settingsDialog.open) settingsDialog.close();
    }, 200);
  }

  /** Porta do Redirect URI devolvido pelo servidor (cai para a da página). */
  function redirectPort(uri) {
    try {
      const u = new URL(uri);
      if (u.port) return u.port;
    } catch (e) { /* usa a da página */ }
    return window.location.port || "80";
  }

  /** `target === "net"` rola até "Acesso pela rede" e foca o campo do PIN. */
  async function openSettings(target, opts) {
    if (settingsDialog.open) return;
    // v2.8 (modo contas): as Configurações têm itens do ADM (Spotify, saídas de som, segurança) e as Contas (B8)
    if (auth.modoContas && !["spotify_config", "som", "seguranca", "contas"].some(pode)) return;
    // aviso do Spotify (volta "nocfg" do login) só faz sentido para quem configura o Spotify (o gerente veria a
    // gaveta só com Contas e o aviso escondido)
    if (opts && opts.aviso && !pode("spotify_config")) return;
    showSettingsError("");
    clearCodeInvalid();
    showSettingsWarn(opts && typeof opts.aviso === "string" ? opts.aviso : "");
    resetNetForm();
    renderNetSection();
    settingsClientSecret.value = "";
    // nada de pré-preencher com o endereço da página: só mostra o que o servidor devolver
    settingsRedirectUri.textContent = "carregando…";
    settingsRedirectUri.dataset.ready = "";
    const remote = isRemote();
    spotifyFields.hidden = remote;
    spotifyRemoteNote.hidden = !remote;
    btnSettingsSave.hidden = remote;
    btnSettingsCancel.textContent = remote || !pode("spotify_config") ? "Fechar" : "Cancelar"; // v2.8: gerente só vê Contas
    if (auth.supported && auth.local && pode("seguranca")) { refreshLocalAuthInfo(); segLoadRemotos(); } // atualiza alertas, bloqueio e pendentes da rede
    settingsClientId.readOnly = true;
    settingsClientSecret.readOnly = true;
    btnSettingsSave.setAttribute("aria-disabled", "true"); // só libera se a config carregar
    let loaded = false;
    settingsDialog.showModal();
    somAoAbrir(target === "som");
    contasAoAbrirSettings(); // v2.8 (B8)
    if (target === "net" && !netSection.hidden && !netLocal.hidden) {
      netSection.scrollIntoView({ block: "nearest" });
      pinNew.focus({ preventScroll: true });
    }
    if (remote || !pode("spotify_config")) return; // v2.8: GET /api/spotify/config é só do ADM
    try {
      const { data } = await getJSON("/api/spotify/config", { timeout: 8000 });
      settingsClientId.value = typeof data.client_id === "string" ? data.client_id : "";
      settingsClientSecret.placeholder = data.has_secret
        ? "já configurado — deixe em branco para manter"
        : "cole o Client Secret aqui";
      if (typeof data.redirect_uri === "string" && data.redirect_uri) {
        settingsRedirectUri.textContent = data.redirect_uri;
        settingsRedirectUri.dataset.ready = "1";
        setText(redirectHint, "Cadastre exatamente este endereço no painel do Spotify. Para conectar, use o computador da loja abrindo http://127.0.0.1:" + redirectPort(data.redirect_uri) + " — o Spotify não aceita localhost nem o IP da rede.");
      } else {
        settingsRedirectUri.textContent = "não foi possível carregar";
      }
      loaded = true;
    } catch (e) {
      // não libera a edição: salvar sem ter lido a config poderia apagar o Client ID salvo
      settingsRedirectUri.textContent = "não foi possível carregar";
      showSettingsError("Não foi possível carregar a configuração atual. Feche e abra de novo.");
    } finally {
      if (loaded) {
        settingsClientId.readOnly = false;
        settingsClientSecret.readOnly = false;
        btnSettingsSave.removeAttribute("aria-disabled");
      }
    }
  }

  settingsForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (btnSettingsSave.getAttribute("aria-disabled") === "true" || isRemote()) return;
    // limpa o que costuma vir junto ao copiar (espaços, aspas) e confere o formato antes de enviar
    const clientId = cleanSpotifyCode(settingsClientId.value);
    const secret = cleanSpotifyCode(settingsClientSecret.value);
    settingsClientId.value = clientId;
    settingsClientSecret.value = secret;
    showSettingsError("");
    clearCodeInvalid();
    if (!clientId && !secret) {
      showSettingsError("Preencha o Client ID ou o Client Secret.");
      return;
    }
    const values = [clientId, secret];
    const bad = SP_CODE_FIELDS.find((f, i) => values[i] && !SP_CODE_RE.test(values[i]));
    if (bad) { showCodeError(bad); return; }
    const body = {};
    if (clientId) body.client_id = clientId; // vazio nunca é enviado (apagaria o salvo)
    if (secret) body.client_secret = secret;

    btnSettingsSave.setAttribute("aria-disabled", "true");
    btnSettingsSave.classList.add("is-loading");
    try {
      const { ok, data } = await postJSON("/api/spotify/config", body);
      if (ok && data.ok) {
        settingsClientSecret.value = "";
        closeSettings();
        const needsConnect = sp.connected === false;
        toast(needsConnect ? "Configuração do Spotify salva. Agora clique em Conectar Spotify." : "Configuração do Spotify salva.", "success");
        if (sp.alert === "nocfg" || sp.alert === "credenciais") { sp.alert = null; renderSpotifyAlert(); }
        refreshSpotifyStatus(); // o card passa de "Configure" para "Conecte"
      } else {
        const field = SP_CODE_FIELDS.find((f) => f.campo === data.campo);
        if (ok === false && field && data.error === SP_CODE_MSG) showCodeError(field);
        else showSettingsError(typeof data.error === "string" && data.error ? data.error : "Não foi possível salvar a configuração.");
      }
    } catch (err) {
      showSettingsError("Não foi possível salvar a configuração do Spotify.");
    } finally {
      btnSettingsSave.removeAttribute("aria-disabled");
      btnSettingsSave.classList.remove("is-loading");
    }
  });

  btnSettings.addEventListener("click", () => openSettings());
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-open-settings]");
    if (!trigger) return;
    if (!pode("spotify_config")) return; // v2.8
    if (isRemote()) { toast(REMOTE_SPOTIFY_MSG, "info"); return; }
    openSettings();
  });
  btnSettingsCancel.addEventListener("click", closeSettings);
  // Esc: fecha com animação
  settingsDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeSettings(); });
  // clique no fundo (fora da gaveta) fecha
  settingsDialog.addEventListener("click", (e) => { if (e.target === settingsDialog) closeSettings(); });

  btnCopyUri.addEventListener("click", async () => {
    if (settingsRedirectUri.dataset.ready !== "1") return; // ainda carregando (ou falhou)
    const text = settingsRedirectUri.textContent || "";
    try {
      await navigator.clipboard.writeText(text);
      toast("Redirect URI copiada.", "success", { duration: 2200 });
    } catch (e) {
      // sem permissão de área de transferência: seleciona o texto para copiar à mão
      const range = document.createRange();
      range.selectNodeContents(settingsRedirectUri);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      toast("Selecionei o endereço — use Ctrl+C para copiar.", "info");
    }
  });

  // ======================================================================
  // 17b. Acesso por PIN (porta de entrada + seção nas Configurações)
  // ======================================================================
  // O servidor guarda a sessão num cookie HttpOnly: aqui o PIN só passa pela
  // memória até o POST e o campo é limpo logo em seguida (nunca vai ao storage).
  const PIN_RE = /^[0-9]{6,8}$/;
  const GATE_TUNNEL_MSG = "O Proclamare detectou um encaminhamento de rede (túnel) para este computador e bloqueou o acesso sem PIN. Feche o encaminhamento, ou defina um PIN pela linha de comando (python server.py --definir-pin), ou inicie com PROCLAMARE_CONFIAR_LOOPBACK=1.";
  const PIN_HINT_KEY = "proclamare_pin_hint"; // sessionStorage: aviso "defina um PIN" uma vez por sessão
  let gateMode = ""; // "" (painel liberado) | boot | pin | login | off | down
  let contaUltima = null; // v2.8: id da última conta logada nesta aba (outra pessoa entrou = limpa o que a anterior digitou)
  let loginBusy = false;
  let blockTimer = 0;
  let netBusy = false;
  let shuttingDown = false; // v2.5: o Proclamare foi desligado por este painel — nada mais fala com o servidor

  /** Para tudo que fala com o servidor (polls, long-poll, player, buscas). */
  function stopAll() {
    authLocked = true;
    limiteLimparIncerto();
    tocadorSobrevivendo = false;
    scheduler.clear();
    stopYoutubeLoop();
    if (ytPlayer || ytCreating) destroyYoutubePlayer();
    ytMode = "control"; // o modo salvo é restaurado por startApp()
    ytPendingLoad = null;
    stopFile();
    pararMenosTocadorComum();
  }

  /** O que stopAll e pararMenosTocador fazem igual: buscas, envios, diálogos e avisos. */
  function pararMenosTocadorComum() {
    libStopAll();
    listsProgStopAll(); // v2.6: diálogos, buscas e estado de Listas e Programação
    if (searchCtrl) { searchCtrl.abort(); searchCtrl = null; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    toastHost.replaceChildren();
    contasHistLimpar(); // v2.8 (B8): a lista de contas e o histórico de anúncios não ficam para a próxima pessoa
    for (const d of [settingsDialog, msgsDialog, powerDialog, limiteDialog, admDialog, senhaDialog, todosDialog]) if (d.open) d.close();
  }

  /**
   * v2.8 (B6b): a aba "Tocador da loja" do PC das caixas sobrevive ao bloqueio. A porta fecha (nenhuma outra
   * chamada sai), mas o heartbeat, o long-poll de comandos, o "pop" da fila e o <audio>/YouTube continuam: o
   * servidor libera exatamente essas rotas para o PC das caixas, com ou sem sessão (ROTAS_TOCADOR_LOCAL).
   */
  const tocadorPodeSobreviver = () => auth.supported && auth.local && ytMode === "player" && !shuttingDown;

  function pararMenosTocador() {
    authLocked = true;
    limiteLimparIncerto();
    tocadorSobrevivendo = true;
    scheduler.keepOnly(["yt-heartbeat", "yt-lamp"]);
    pararMenosTocadorComum();
  }

  /** Fecha a porta: com o Tocador tocando no PC das caixas, sem pará-lo; senão para tudo. */
  function fecharPorta() {
    if (tocadorSobrevivendo || tocadorPodeSobreviver()) pararMenosTocador();
    else stopAll();
  }

  /**
   * v2.8: o PC das caixas abriu (ou recarregou) a aba marcada como Tocador da loja e ninguém está logado: o
   * Tocador começa sozinho por trás da tela de entrar (só heartbeat, long-poll e fila; o resto espera o login).
   */
  function iniciarTocadorSemLogin() {
    if (!(auth.supported && auth.local) || store.get(LS.ytMode) !== "player" || shuttingDown) return;
    authLocked = true;
    limiteLimparIncerto();
    tocadorSobrevivendo = true;
    scheduler.add("yt-heartbeat", pushYoutubeState, 3000, { always: true, immediate: true, enabled: () => ytMode === "player" });
    scheduler.add("yt-lamp", pollYoutubeState, 15000, { enabled: ytLampAtivo, immediate: true });
    // applyYoutubeMode já deixa o painel do Tocador renderizado (fora de vista) para o player do YouTube nascer
    if (ytMode !== "player") applyYoutubeMode("player", false);
  }

  /**
   * Mostra a porta: "pin" (digitar), "login" (usuário e senha), "off" (desativado/sem conexão), "contas" (v2.8, P7:
   * as contas sumiram; ninguém entra) ou "boot" (verificando).
   */
  function showGate(mode, opts) {
    const o = opts || {};
    gateMode = mode;
    rootEl.dataset.gate = mode;
    // v2.8: com o Tocador tocando atrás, a porta fica POR CIMA do painel (que segue renderizado, mas inerte)
    if (tocadorSobrevivendo) rootEl.dataset.gateSobre = "1";
    else delete rootEl.dataset.gateSobre;
    appEl.inert = tocadorSobrevivendo;
    gate.classList.remove("is-leaving");
    // "boot" (verificando) só mostra a porta vazia quando ela cobre o painel do Tocador (senão o painel da pessoa
    // anterior apareceria por um instante)
    gate.hidden = mode === "boot" && !tocadorSobrevivendo;
    gatePinView.hidden = mode !== "pin";
    gateLoginView.hidden = mode !== "login";
    gateOffView.hidden = mode !== "off";
    gateDownView.hidden = mode !== "down";
    gateContasView.hidden = mode !== "contas";
    gateTunnel.hidden = !(mode === "pin" && auth.loopbackSuspenso);
    if (mode === "pin") {
      endBlock(true);
      gatePinInput.value = "";
      setPinFeedback(o.notice || "", false);
      gatePinInput.focus();
    } else if (mode === "login") {
      endLoginBlock(true);
      gatePass.value = "";
      setLoginFeedback(o.notice || "", false);
      // o fiscal precisa entrar em segundos: o foco já vai para o Usuário (ou para a Senha, se o usuário ficou)
      (gateUser.value ? gatePass : gateUser).focus();
    } else if (mode === "off") {
      if (o.tunnel) {
        // v2.7.1: túnel detectado e sem PIN; o servidor explica a saída (fechar o túnel, --definir-pin, CONFIAR_LOOPBACK=1)
        setText(gateOffTitle, "Acesso bloqueado por segurança");
        setText(gateOffText, typeof o.message === "string" && o.message ? str(o.message, 400) : GATE_TUNNEL_MSG);
      } else if (o.unreachable) {
        setText(gateOffTitle, "Sem conexão com o servidor");
        setText(gateOffText, "Confira se o computador da loja está ligado e se este aparelho está na mesma rede.");
      } else {
        setText(gateOffTitle, "Acesso pela rede desativado");
        setText(gateOffText, "Para controlar as caixas por este aparelho, defina um PIN no computador da loja, em Configurações → Acesso pela rede.");
      }
      btnGateRetry.focus();
    } else if (mode === "down") {
      gateDownTitle.focus();
    } else if (mode === "contas") {
      if (typeof o.message === "string" && o.message) setText(gateContasText, str(o.message, 400));
      // o servidor segue tocando os horários; a música desta aba só se ela for o Tocador da loja do PC das caixas
      setText(gateContasMusica, tocadorSobrevivendo
        ? "A música desta aba e os horários agendados continuam tocando."
        : "Os horários agendados continuam tocando.");
      gateContasTitle.focus();
    }
  }

  /**
   * v2.8 (P7): 503 "contas_indisponivel" (ou o campo do /api/auth/status). Fecha a porta como no fim da sessão (o
   * Tocador do PC das caixas continua) e mostra o aviso. Sem novas tentativas automáticas: o servidor não volta
   * sozinho (é preciso restaurar o contas.json ou rodar --esquecer-contas); "Conferir de novo" relê uma vez.
   */
  function mostrarContasIndisponiveis(data) {
    const msg = data && typeof data.error === "string" && data.error ? data.error : "";
    if (authLocked && gateMode === "contas") {
      if (msg) setText(gateContasText, str(msg, 400));
      return;
    }
    const anterior = auth.conta;
    fecharPorta();
    contaUltima = anterior && typeof anterior.id === "string" ? anterior.id : contaUltima;
    auth.modoContas = true;
    auth.authenticated = false;
    auth.conta = null;
    auth.permissoes = [];
    auth.precisaCriarAdm = false;
    if (auth.local) gateUser.value = "";
    renderConta();
    showGate("contas", { message: msg });
  }

  /** Chamado pelo helper de API quando o servidor recusa por falta de sessão/PIN. */
  function lockApp(code, data) {
    if (authLocked) return;
    // v2.8: 401 com codigo "login_requerido" = o servidor está em modo contas (ex.: aba antiga com cookie de PIN
    // depois de criado o primeiro ADM, ou a sessão de 5 min do PC das caixas venceu)
    if (code === "pin_requerido" && data && data.codigo === "login_requerido") auth.modoContas = true;
    auth.authenticated = false;
    if (auth.modoContas && code === "pin_requerido") {
      const anterior = auth.conta;
      fecharPorta(); // o Tocador do PC das caixas segue tocando
      contaUltima = anterior && typeof anterior.id === "string" ? anterior.id : contaUltima;
      auth.conta = null;
      auth.permissoes = [];
      // PC das caixas é compartilhado: a próxima pessoa não encontra o usuário de quem saiu já preenchido
      if (auth.local) gateUser.value = "";
      renderConta();
      showGate("login", { notice: anterior ? "Sua sessão terminou. Entre de novo." : "" });
      return;
    }
    stopAll();
    if (code === "pin_nao_configurado") {
      auth.pinConfigured = false;
      const tunel = !!data && data.codigo === "loopback_suspenso";
      showGate("off", tunel ? { tunnel: true, message: data.error } : undefined);
    } else {
      showGate("pin", { notice: "Sua sessão terminou. Digite o PIN de novo." });
    }
  }

  // ---- Desligar o Proclamare (v2.5): botão ⏻ só no PC local ----
  // POST /api/sistema/desligar {} -> 202 {ok:true}; o servidor encerra uns 0,5 s depois.
  // 409 = há anúncio tocando (não desliga). Remoto = 403 mesmo com PIN (o botão nem aparece).
  let powerBusy = false;

  function showPowerError(text) {
    powerError.hidden = !text;
    setText(powerError, text || "");
  }

  function openPowerDialog() {
    if (!auth.podeDesligar || shuttingDown || powerDialog.open || authLocked) return;
    showPowerError("");
    powerTeste.hidden = teste.tocando !== true; // D1: desligar também corta o teste das caixas em loop
    powerDialog.showModal();
    btnPowerCancel.focus(); // o padrão seguro é NÃO desligar
  }

  function closePowerDialog() {
    if (powerBusy) return;
    closeDialogAnimated(powerDialog);
  }

  /** Servidor aceitou o desligamento: para tudo desta aba e mostra a tela calma. */
  function showShutdown() {
    shuttingDown = true;
    powerBusy = false;
    stopAll(); // para o <audio>, o player do YouTube, o long-poll e todos os polls; fecha diálogos
    btnPower.hidden = true;
    document.title = "Proclamare desligado";
    showGate("down");
  }

  async function confirmPower() {
    if (powerBusy || shuttingDown) return;
    powerBusy = true;
    showPowerError("");
    btnPowerConfirm.classList.add("is-loading");
    btnPowerConfirm.setAttribute("aria-disabled", "true");
    btnPowerCancel.setAttribute("aria-disabled", "true");
    let done = false;
    try {
      const r = await postJSON("/api/sistema/desligar", {}, { timeout: 8000 });
      if (r.status === 202 && r.data.ok === true) {
        done = true;
        showShutdown();
        return;
      }
      if (r.status === 409) showPowerError(typeof r.data.error === "string" && r.data.error ? r.data.error : "Espere o anúncio terminar.");
      else if (r.status === 403 && r.data.codigo === "sem_permissao") {
        // v2.8: o perfil não pode desligar (o servidor diz "Peça a um gerente."); sem nova tentativa, o botão some
        showPowerError(typeof r.data.error === "string" && r.data.error ? str(r.data.error, 200) : "Seu perfil não pode desligar o Proclamare.");
        auth.podeDesligar = false;
        btnPower.hidden = true;
      } else if (r.status === 403) showPowerError("Só dá para desligar pelo computador do Proclamare.");
      else showPowerError(typeof r.data.error === "string" && r.data.error ? r.data.error : "Não foi possível desligar agora. Tente de novo.");
    } catch (err) {
      if (err.name !== "AuthLockedError") showPowerError("Não foi possível falar com o servidor. Tente de novo.");
    } finally {
      if (!done) {
        powerBusy = false;
        btnPowerConfirm.classList.remove("is-loading");
        btnPowerConfirm.removeAttribute("aria-disabled");
        btnPowerCancel.removeAttribute("aria-disabled");
      }
    }
  }

  btnPower.addEventListener("click", openPowerDialog);
  btnPowerCancel.addEventListener("click", closePowerDialog);
  btnPowerConfirm.addEventListener("click", confirmPower);
  powerDialog.addEventListener("cancel", (e) => { e.preventDefault(); closePowerDialog(); });
  onBackdropClick(powerDialog, closePowerDialog);

  // ---- Tela de PIN ----
  function setPinFeedback(text, isError) {
    setText(gatePinMsg, text);
    gatePinMsg.classList.toggle("is-error", !!isError);
    gatePinBox.classList.toggle("is-error", !!isError);
  }

  function shakePin() {
    gatePinBox.classList.remove("is-shake");
    void gatePinBox.offsetWidth; // reinicia a animação
    gatePinBox.classList.add("is-shake");
  }
  gatePinBox.addEventListener("animationend", () => gatePinBox.classList.remove("is-shake"));

  function setLoginBusy(on) {
    loginBusy = on;
    btnGateLogin.classList.toggle("is-loading", on);
    btnGateLogin.setAttribute("aria-disabled", String(on || !!blockTimer));
    if (on) btnGateLogin.setAttribute("aria-busy", "true");
    else btnGateLogin.removeAttribute("aria-busy");
  }

  /** Encerra o bloqueio por excesso de tentativas (silent = sem aviso nem foco). */
  function endBlock(silent) {
    if (blockTimer) { clearInterval(blockTimer); blockTimer = 0; }
    gatePinInput.disabled = false;
    gatePinCount.hidden = true;
    btnGateLogin.setAttribute("aria-disabled", String(loginBusy));
    if (!silent) {
      setPinFeedback("Você já pode tentar de novo.", false);
      gatePinInput.focus();
    }
  }

  function startBlock(seconds, msg) {
    const end = Date.now() + clamp(Math.ceil(seconds), 1, 86400) * 1000;
    if (blockTimer) clearInterval(blockTimer);
    gatePinInput.value = "";
    gatePinInput.disabled = true;
    btnGateLogin.setAttribute("aria-disabled", "true");
    setPinFeedback(msg || "Muitas tentativas. Aguarde para tentar de novo.", true);
    gatePinCount.hidden = false;
    const tick = () => {
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) { endBlock(false); return; }
      setText(gatePinCount, formatTime(left * 1000));
    };
    blockTimer = setInterval(tick, 1000);
    tick();
  }

  gatePinInput.addEventListener("input", () => {
    // só dígitos (colar "12 34" ou letras no celular não passa)
    const clean = gatePinInput.value.replace(/\D/g, "");
    if (clean !== gatePinInput.value) gatePinInput.value = clean;
    if (gatePinBox.classList.contains("is-error") && !blockTimer) setPinFeedback("", false);
  });

  gatePinForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (loginBusy || blockTimer) return;
    const pin = gatePinInput.value;
    if (!PIN_RE.test(pin)) {
      setPinFeedback("O PIN tem de 6 a 8 números.", true);
      shakePin();
      gatePinInput.focus();
      return;
    }
    gatePinInput.value = ""; // o PIN não fica no campo depois do envio
    setPinFeedback("", false);
    setLoginBusy(true);
    try {
      const { ok, status, data } = await postJSON("/api/auth/login", { pin }, { auth: true, timeout: 10000 });
      if (ok && data.ok) {
        setLoginBusy(false);
        auth.authenticated = true;
        auth.pinConfigured = true;
        enterApp();
        return;
      }
      if (status === 429) {
        // v2.7.1: o servidor explica (bloqueio por IP, escalada, teto do dia, limite do PIN certo)
        startBlock(Number(data.bloqueado_por_s) || 60, typeof data.error === "string" && data.error ? str(data.error, 160) : "");
      } else if (status === 403 && data.auth === "pin_nao_configurado") {
        auth.pinConfigured = false;
        showGate("off");
      } else if (status === 503 && data.codigo === "contas_indisponivel") {
        // v2.8 (P7): request() já mostrou a tela "Ninguém consegue entrar agora"
      } else if (status === 400 && data.codigo === "modo_contas") {
        // v2.8: criaram a primeira conta enquanto esta tela estava aberta: agora é usuário e senha
        auth.modoContas = true;
        showGate("login", { notice: "O Proclamare agora usa usuário e senha." });
      } else if (status === 401) {
        const base = typeof data.error === "string" && data.error ? data.error : "PIN incorreto.";
        const left = Number.isInteger(data.tentativas_restantes) ? data.tentativas_restantes : null;
        const extra = left === null ? "" : left === 1 ? " Resta 1 tentativa." : " Restam " + left + " tentativas.";
        setPinFeedback(base + extra, true);
        shakePin();
        gatePinInput.focus();
      } else {
        setPinFeedback(typeof data.error === "string" && data.error ? data.error : "Não foi possível entrar. Tente de novo.", true);
        shakePin();
        gatePinInput.focus();
      }
    } catch (err) {
      setPinFeedback("Sem conexão com o servidor. Tente de novo.", true);
      gatePinInput.focus();
    } finally {
      setLoginBusy(false);
    }
  });

  // ---- Tela de entrar com usuário e senha (v2.8, modo contas) ----
  // POST /api/auth/login {usuario, senha}: 200 {ok, conta, permissoes} + cookie; 401 = SEMPRE "Usuário ou senha
  // incorretos." (o servidor nunca diz se o usuário existe); 429 = bloqueio (mostra o texto do servidor). A senha só
  // passa pela memória até o POST e o campo é limpo logo em seguida (nunca vai ao storage).
  let entrarBusy = false;
  let entrarTimer = 0;

  function setLoginFeedback(text, isError) {
    setText(gateLoginMsg, text);
    gateLoginMsg.classList.toggle("is-error", !!isError);
    gatePassBox.classList.toggle("is-error", !!isError);
  }

  function shakeLogin() {
    gatePassBox.classList.remove("is-shake");
    void gatePassBox.offsetWidth; // reinicia a animação
    gatePassBox.classList.add("is-shake");
  }
  gatePassBox.addEventListener("animationend", () => gatePassBox.classList.remove("is-shake"));

  function setEntrarBusy(on) {
    entrarBusy = on;
    btnGateEntrar.classList.toggle("is-loading", on);
    btnGateEntrar.setAttribute("aria-disabled", String(on || !!entrarTimer));
    if (on) btnGateEntrar.setAttribute("aria-busy", "true");
    else btnGateEntrar.removeAttribute("aria-busy");
  }

  function endLoginBlock(silent) {
    if (entrarTimer) { clearInterval(entrarTimer); entrarTimer = 0; }
    gateUser.disabled = false;
    gatePass.disabled = false;
    gateLoginCount.hidden = true;
    btnGateEntrar.setAttribute("aria-disabled", String(entrarBusy));
    if (!silent) {
      setLoginFeedback("Você já pode tentar de novo.", false);
      (gateUser.value ? gatePass : gateUser).focus();
    }
  }

  function startLoginBlock(seconds, msg) {
    const end = Date.now() + clamp(Math.ceil(seconds), 1, 86400) * 1000;
    if (entrarTimer) clearInterval(entrarTimer);
    gatePass.value = "";
    gateUser.disabled = true;
    gatePass.disabled = true;
    btnGateEntrar.setAttribute("aria-disabled", "true");
    setLoginFeedback(msg || "Muitas tentativas. Aguarde para tentar de novo.", true);
    gateLoginCount.hidden = false;
    const tick = () => {
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) { endLoginBlock(false); return; }
      setText(gateLoginCount, formatTime(left * 1000));
    };
    entrarTimer = setInterval(tick, 1000);
    tick();
  }

  for (const input of [gateUser, gatePass]) {
    input.addEventListener("input", () => {
      if (gateLoginMsg.classList.contains("is-error") && !entrarTimer) setLoginFeedback("", false);
    });
  }

  gateLoginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (entrarBusy || entrarTimer) return;
    const usuario = gateUser.value.trim().toLowerCase(); // o servidor faz o mesmo (strip + minúsculas)
    const senha = gatePass.value;
    if (!usuario) {
      setLoginFeedback("Digite o seu usuário.", true);
      gateUser.focus();
      return;
    }
    if (!senha) {
      // Enter no campo Usuário só leva para a Senha, sem bronca
      if (document.activeElement === gateUser) setLoginFeedback("", false);
      else setLoginFeedback("Digite a sua senha.", true);
      gatePass.focus();
      return;
    }
    gatePass.value = ""; // a senha não fica no campo depois do envio
    setLoginFeedback("", false);
    setEntrarBusy(true);
    try {
      const { ok, status, data } = await postJSON("/api/auth/login", { usuario, senha }, { auth: true, timeout: 15000 });
      if (ok && data.ok) {
        // relê o status (conta, permissões, pode_desligar, segurança) e abre o painel do perfil; o botão segue
        // "carregando" até lá (nada de segundo envio)
        await boot();
        return;
      }
      if (status === 429) {
        startLoginBlock(Number(data.bloqueado_por_s) || 60, typeof data.error === "string" && data.error ? str(data.error, 200) : "");
      } else if (status === 401) {
        // mensagem única do servidor; o nº de tentativas restantes é por aparelho/rede (nunca diz se o usuário existe)
        const base = typeof data.error === "string" && data.error ? str(data.error, 120) : "Usuário ou senha incorretos.";
        const left = isRemote() && Number.isInteger(data.tentativas_restantes) && data.tentativas_restantes <= 3 ? data.tentativas_restantes : null;
        const extra = left === null ? "" : left === 1 ? " Resta 1 tentativa." : " Restam " + left + " tentativas.";
        setLoginFeedback(base + extra, true);
        shakeLogin();
        gatePass.focus();
      } else if (status === 503 && data.codigo === "contas_indisponivel") {
        // v2.8 (P7): request() já mostrou a tela "Ninguém consegue entrar agora"
      } else if (status === 400 && data.codigo === "modo_contas") {
        boot(); // o servidor voltou a pedir PIN (não deveria acontecer): relê e mostra a tela certa
      } else {
        setLoginFeedback(typeof data.error === "string" && data.error ? str(data.error, 200) : "Não foi possível entrar. Tente de novo.", true);
        shakeLogin();
        gatePass.focus();
      }
    } catch (err) {
      setLoginFeedback("Sem conexão com o servidor. Tente de novo.", true);
      gatePass.focus();
    } finally {
      setEntrarBusy(false);
    }
  });

  btnGateRetry.addEventListener("click", () => { if (!booting) boot(); });
  // v2.8 (P7): uma leitura por clique (nunca em laço)
  btnGateContasRetry.addEventListener("click", () => {
    if (booting || btnGateContasRetry.getAttribute("aria-disabled") === "true") return;
    boot();
  });

  /** Fecha a porta com um fade e inicia o painel. */
  function enterApp() {
    const fromGate = gateMode === "pin" || gateMode === "off" || gateMode === "login" || gateMode === "contas";
    // v2.8: com o Tocador por trás, o painel aparece durante o fade da porta: já com a conta, as permissões e sem o
    // texto da pessoa anterior
    renderConta();
    aplicarPermissoes();
    limparDaPessoaAnterior();
    const finish = () => {
      gateMode = "";
      delete rootEl.dataset.gate;
      delete rootEl.dataset.gateSobre;
      appEl.inert = false;
      gateAutoplay.hidden = true;
      autoplayPendente = false;
      gate.hidden = true;
      gate.classList.remove("is-leaving");
      if (fromGate) playEnter(appEl);
      startApp();
    };
    if (fromGate && !prefersReducedMotion()) {
      gate.classList.add("is-leaving");
      setTimeout(finish, 200);
    } else {
      finish();
    }
  }

  // ---- Configurações: "Acesso pela rede" ----
  function renderNetSection() {
    if (auth.modoContas) {
      // v2.8: o PIN não vale mais. Fica só "Desconectar todos os aparelhos" para o ADM no PC das caixas (encerra
      // TODAS as sessões, inclusive a dele); o "Sair" de cada pessoa está na barra da conta.
      const showAdm = auth.supported && auth.local && pode("seguranca");
      netSection.hidden = !showAdm;
      netLocal.hidden = !showAdm;
      netRemote.hidden = true;
      pinCampos.hidden = true;
      netContas.hidden = true;
      pinChangeConfirm.hidden = true;
      pinDisableConfirm.hidden = true;
      setText(netState, "O Proclamare usa contas: cada pessoa entra com o próprio usuário e senha.");
      netState.classList.add("is-on");
      // v2.8 (P2): sem opções de revisão (o servidor as deixa desligadas em modo contas): nada é desativado
      setText(revokeHint, "Todas as pessoas conectadas, inclusive você, vão precisar entrar de novo. Horários, listas e mensagens ficam como estão.");
      revokeRevHost.hidden = true;
      netRevokeRow.hidden = !showAdm;
      if (!showAdm) revokeConfirm.hidden = true;
      return;
    }
    pinCampos.hidden = false;
    revokeRevHost.hidden = false;
    setText(revokeHint, "Quem estiver usando o painel pela rede vai precisar digitar o PIN de novo.");
    const showLocal = auth.supported && auth.local;
    const showRemote = auth.supported && !auth.local && auth.authenticated;
    netSection.hidden = !(showLocal || showRemote);
    netLocal.hidden = !showLocal;
    netRemote.hidden = !showRemote;
    netContas.hidden = !(showLocal && auth.precisaCriarAdm); // v2.8: a passagem para as contas (só no PC das caixas)
    if (showLocal) {
      setText(netState, auth.pinConfigured
        ? "PIN definido — outros aparelhos da rede entram com ele."
        : "Acesso pela rede desativado — só este computador controla o painel.");
      netState.classList.toggle("is-on", auth.pinConfigured);
      btnPinDisable.hidden = !auth.pinConfigured;
      if (!auth.pinConfigured) pinDisableConfirm.hidden = true;
      netRevokeRow.hidden = !auth.pinConfigured;
      if (!auth.pinConfigured) revokeConfirm.hidden = true;
    }
  }

  function showPinError(message) {
    pinError.textContent = message;
    pinError.hidden = !message;
  }

  function resetNetForm() {
    pinNew.value = "";
    pinConfirm.value = "";
    showPinError("");
    pinDisableConfirm.hidden = true;
    revokeConfirm.hidden = true;
    pinChangeConfirm.hidden = true;
    spDiscConfirm.hidden = true;
    showSpDiscError("");
    showSegError("");
  }

  /** Guarda os campos extras que o status traz só para o PC local. */
  function readLocalAuthInfo(d) {
    auth.falhas = Number.isInteger(d.falhas_recentes) && d.falhas_recentes > 0 ? d.falhas_recentes : 0;
    auth.bloqueioS = Number.isInteger(d.bloqueio_global_s) && d.bloqueio_global_s > 0 ? d.bloqueio_global_s : 0;
    segParse(d.seguranca); // v2.7.1
    renderSeg();
  }

  async function refreshLocalAuthInfo() {
    try {
      const r = await getJSON("/api/auth/status", { auth: true, timeout: 5000 });
      if (r.ok && r.data.local === true) { readLocalAuthInfo(r.data); renderNetSection(); }
    } catch (e) { /* mantém o que já se sabe */ }
  }

  // ---- Segurança (v2.7.1): só no PC da loja ----
  // GET /api/auth/status traz "seguranca"; o servidor recusa (403) tudo isto para aparelhos remotos.
  const seg = {
    ok: false, alerta: false, falhas24: 0, falhasNovas: 0, bloqueioS: 0,
    logins: [], ultimos: [], fortes: [], fracos: [], confianca: true, modo: "auto", pendentes: 0,
    travado: false, travaManual: false, bloqueios: 0,
    sig: "", remotos: null, remotosSig: null, remotosBusy: false, busy: false, tudoTimer: 0,
  };

  const segNomes = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x).map((x) => str(x, 40)).slice(0, 8) : []);
  const segInt = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
  const SEG_ID_RE = /^[A-Za-z0-9_.-]{1,64}$/;

  function segLoginsParse(v) {
    const out = [];
    for (const x of Array.isArray(v) ? v.slice(0, 20) : []) {
      if (!x || typeof x.ip !== "string" || !x.ip) continue;
      out.push({ em: typeof x.em === "string" ? x.em.slice(0, 40) : "", ip: str(x.ip, 64), novo: x.novo === true });
    }
    return out;
  }

  /** Lê o bloco "seguranca" do status (ausente em servidor antigo: a seção some). */
  function segParse(d) {
    if (!d || typeof d !== "object") { seg.ok = false; return; }
    const t = d.tuneis && typeof d.tuneis === "object" ? d.tuneis : {};
    seg.ok = true;
    seg.alerta = d.alerta === true;
    seg.falhas24 = segInt(d.falhas_24h);
    seg.falhasNovas = segInt(d.falhas_novas);
    seg.bloqueioS = segInt(d.bloqueio_global_s);
    seg.logins = segLoginsParse(d.logins_novos);
    seg.ultimos = segLoginsParse(d.ultimos_logins).slice(0, 10);
    seg.fortes = segNomes(t.fortes);
    seg.fracos = segNomes(t.fracos);
    seg.confianca = t.confianca_loopback !== false;
    seg.modo = t.modo === "0" || t.modo === "1" ? t.modo : "auto";
    seg.pendentes = segInt(d.pendentes_remotos);
    seg.travado = d.login_travado === true;
    seg.travaManual = d.login_trava_manual === true;   // só o dono destrava (bloqueio_global_s vem null)
    seg.bloqueios = segInt(d.bloqueios_ativos);
  }

  /** "hoje, 14:32" / "ontem, 09:10" / "03/10, 18:45" a partir de ISO ou de epoch em segundos. */
  function segQuando(v) {
    const d = typeof v === "string" ? new Date(v) : isNum(v) && v > 0 ? new Date(v * (v > 1e11 ? 1 : 1000)) : null;
    if (!d || Number.isNaN(d.getTime())) return "";
    const hh = pad2(d.getHours()) + ":" + pad2(d.getMinutes());
    const agora = new Date();
    if (d.toDateString() === agora.toDateString()) return "hoje, " + hh;
    const ontem = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
    if (d.toDateString() === ontem.toDateString()) return "ontem, " + hh;
    return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1) + ", " + hh;
  }

  const listaNomes = (a) => a.join(", ");

  function showSegError(text) {
    segError.hidden = !text;
    setText(segError, text || "");
  }

  /** Selo no botão de Configurações + a seção "Segurança" (só redesenha se algo mudou). */
  function renderSeg() {
    const show = auth.supported && auth.local && seg.ok;
    segSection.hidden = !show;
    const dot = show && seg.alerta;
    settingsDot.hidden = !dot;
    const rotulo = dot ? "Configurações — há um alerta de segurança" : "Configurações";
    if (btnSettings.getAttribute("aria-label") !== rotulo) {
      btnSettings.setAttribute("aria-label", rotulo);
      btnSettings.title = rotulo;
    }
    if (!show) return;
    const sig = JSON.stringify([seg.alerta, seg.falhas24, seg.falhasNovas, seg.bloqueioS, seg.logins, seg.ultimos, seg.fortes, seg.fracos, seg.confianca, seg.modo, seg.travado, seg.travaManual, seg.bloqueios]);
    if (sig === seg.sig) return;
    seg.sig = sig;

    setText(segState, seg.alerta ? "Há algo para você conferir." : "Nenhum alerta. Tudo certo por aqui.");
    segState.classList.toggle("is-alert", seg.alerta);

    const notas = [];
    if (seg.travado) {
      const horas = Math.max(1, Math.ceil(seg.bloqueioS / 3600));
      const quando = seg.travaManual
        ? "Foi a segunda vez em 7 dias: só acaba quando você liberar aqui."
        : "Acaba sozinho em até " + horas + (horas === 1 ? " hora" : " horas") + ", ou libere aqui.";
      notas.push(["seg__note--bad", "Login pela rede travado para aparelhos desconhecidos (muitas tentativas erradas). " + quando + " Quem já está conectado não é afetado."]);
    }
    if (seg.bloqueios > 0) {
      notas.push(["", (seg.bloqueios === 1 ? "1 aparelho/rede bloqueado" : seg.bloqueios + " aparelhos/redes bloqueados") + (auth.modoContas ? " agora por errar a senha." : " agora por errar o PIN.")]);
    }
    if (seg.falhas24 > 0) {
      let t = (auth.modoContas ? plural(seg.falhas24, "tentativa de login errada", "tentativas de login erradas") : plural(seg.falhas24, "tentativa de PIN errada", "tentativas de PIN erradas")) + " nas últimas 24 horas";
      if (seg.falhasNovas > 0 && seg.falhasNovas < seg.falhas24) t += " (" + seg.falhasNovas + " desde a última vez que você marcou como visto)";
      notas.push([seg.falhasNovas >= 5 ? "" : "seg__note--soft", t + "."]);
    }
    if (seg.logins.length) {
      const l = seg.logins[0];
      notas.push(["", (seg.logins.length === 1 ? "Um aparelho novo entrou pela rede" : seg.logins.length + " aparelhos novos entraram pela rede") + " (" + l.ip + (segQuando(l.em) ? ", " + segQuando(l.em) : "") + "). " + (auth.modoContas ? "Se não foi alguém da equipe, desative a conta ou use “Sair de todos os aparelhos” e troque a senha." : "Se não foi alguém da equipe, troque o PIN.")]);
    }
    if (seg.fortes.length) {
      // com a confiança no loopback suspensa o PC cai na tela de PIN (aviso lá); aqui só chega quem ainda é local
      notas.push(["seg__note--bad", "Há um encaminhamento de rede para o painel (" + listaNomes(seg.fortes) + "). Quem usar esse caminho entra como se estivesse neste computador, sem PIN. Remova o encaminhamento."]);
    }
    if (seg.fracos.length) {
      notas.push(["seg__note--soft", "Programa de acesso remoto em execução (" + listaNomes(seg.fracos) + "). Não há encaminhamento para o painel, mas vale ficar atento."]);
    }
    segAlerts.replaceChildren(...notas.map(([c, t]) => mk("p", "seg__note " + c, t)));

    segLogins.replaceChildren(...seg.ultimos.map((l) => {
      const li = mk("li", "seg__row");
      const main = mk("div", "seg__row-main");
      main.append(mk("span", "seg__row-title", l.ip), mk("span", "seg__row-meta", segQuando(l.em) || "hora desconhecida"));
      li.append(main);
      if (l.novo) li.append(mk("span", "badge badge--warn", "Aparelho novo"));
      return li;
    }));
    segLoginsEmpty.hidden = seg.ultimos.length > 0;
    btnSegVisto.hidden = !seg.alerta;
    btnSegLiberar.hidden = !(seg.travado || seg.bloqueios > 0);
    segLiberarBox.hidden = btnSegLiberar.hidden;
    // se o botão que tinha o foco sumiu (ex.: "Marcar como visto"), o foco vai para o título da seção
    if (document.activeElement === document.body && settingsDialog.open) segTitle.focus({ preventScroll: true });
  }

  async function segPost(url, body, okMsg) {
    if (seg.busy) return false;
    seg.busy = true;
    showSegError("");
    try {
      const r = await postJSON(url, body || {}, { timeout: 10000 });
      if (r.ok && r.data.ok !== false) { if (okMsg) toast(okMsg, "success"); return r; }
      showSegError(typeof r.data.error === "string" && r.data.error ? r.data.error : "Não foi possível concluir. Tente de novo.");
      return r;
    } catch (err) {
      if (err.name !== "AuthLockedError") showSegError("Não foi possível falar com o servidor. Tente de novo.");
      return false;
    } finally {
      seg.busy = false;
    }
  }

  btnSegVisto.addEventListener("click", async () => {
    const r = await segPost("/api/auth/alertas/visto", {}, "Alertas marcados como vistos.");
    if (r && r.ok) await refreshLocalAuthInfo();
  });
  btnSegLiberar.addEventListener("click", async () => {
    const zerar = segZerar.checked === true;
    const r = await segPost("/api/auth/liberar", zerar ? { zerar_escalada: true } : {}, zerar ? "Login pela rede liberado e histórico de bloqueios zerado." : "Login pela rede liberado.");
    if (r && r.ok) { segZerar.checked = false; await refreshLocalAuthInfo(); }
  });

  // ---- "Feito por aparelhos da rede" (revisão) ----
  const SEG_DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const SEG_GRUPOS = [
    ["horarios", "horario", "Horários"],
    ["listas", "lista", "Listas de músicas"],
    ["atalhos", "atalho", "Playlists do Spotify"],
    ["mensagens", "mensagem", "Mensagens prontas"],
    ["musicas", "musica", "Músicas enviadas"],
  ];

  function segDias(h) {
    if (typeof h.data === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(h.data)) return brDate(h.data);
    const dias = Array.isArray(h.dias) ? Array.from(new Set(h.dias.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort() : [];
    if (dias.length === 7) return "todos os dias";
    return dias.map((d) => SEG_DIAS[d]).join(", ");
  }

  function segRemotosParse(d) {
    const p = d.pendentes && typeof d.pendentes === "object" ? d.pendentes : {};
    const out = { total: segInt(p.total), grupos: [] };
    for (const [chave, tipo, titulo] of SEG_GRUPOS) {
      const itens = [];
      for (const x of Array.isArray(d[chave]) ? d[chave].slice(0, 300) : []) {
        if (!x || typeof x.id !== "string" || !SEG_ID_RE.test(x.id)) continue;
        const quando = segQuando(x.alterado_em);
        const meta = [];
        let nome;
        const origem = x.criado_por === "remoto" ? "Criado pela rede" : "Mudado pela rede";
        if (tipo === "horario") {
          nome = str(x.rotulo, 120) || "Horário";
          const t = PROG_TIPOS[x.tipo];
          if (t) meta.push(t.label);
          if (typeof x.hora === "string" && HORA_RE.test(x.hora)) meta.push(x.hora);
          const dias = segDias(x);
          if (dias) meta.push(dias);
          if (x.ativo === false) meta.push("desativado");
          const alvoNome = typeof x.alvo_nome === "string" && x.alvo_nome ? str(x.alvo_nome, 60) : "";
          if (x.motivo === "alvo") {
            const o = x.tipo === "spotify" ? "a playlist" : "a lista";
            meta.push("toca " + o + (alvoNome ? " " + alvoNome + ", mudada" : " mudada") + " pela rede (aprovar aprova " + o + " também)");
          } else {
            meta.push(x.criado_por === "remoto" ? "Criado pela rede" : "Mudado pela rede");
          }
        } else if (tipo === "lista") {
          nome = str(x.nome, 80) || "Lista";
          meta.push(origem);
          if (Number.isInteger(x.total)) meta.push(plural(x.total, "item", "itens"));
        } else if (tipo === "atalho") {
          nome = str(x.nome, 80) || "Playlist";
          meta.push(origem);
        } else if (tipo === "musica") {
          nome = str(x.titulo, 120) || "Música";
          meta.push("Enviada pela rede");
        } else {
          nome = str(x.titulo, 80) || "Mensagem";
          meta.push(origem);
        }
        const q2 = tipo === "musica" ? segQuando(x.enviada_em) : quando;
        if (q2) meta.push(q2);
        itens.push({ id: x.id, nome, meta: meta.join(" · ") });
      }
      if (itens.length) out.grupos.push({ tipo, titulo, itens });
    }
    // preferências e saídas do "Som da loja" mudadas por aparelho (aprovar com id "preferencias" assume tudo)
    if (d.som && typeof d.som === "object" && d.som.pendente === true) {
      const q = segQuando(d.som.alterado_em);
      const saidas = segInt(d.som.saidas);
      const o = [];
      if (isNum(d.som.alterado_em) && d.som.alterado_em > 0) o.push("preferências");
      if (saidas) o.push(plural(saidas, "saída", "saídas"));
      out.grupos.push({ tipo: "som", titulo: "Som da loja", itens: [{ id: "preferencias", nome: "Som da loja", meta: "Mudado pela rede: " + (o.length ? o.join(" e ") : "preferências") + (q ? " · " + q : "") }] });
    }
    // itens que aparelhos da rede APAGARAM (só aviso; "Ok, visto" limpa)
    const rm = d.removidos && typeof d.removidos === "object" ? d.removidos : {};
    const rmPartes = [];
    if (segInt(rm.horarios)) rmPartes.push(plural(segInt(rm.horarios), "horário", "horários"));
    if (segInt(rm.listas)) rmPartes.push(plural(segInt(rm.listas), "lista", "listas"));
    if (segInt(rm.atalhos)) rmPartes.push(plural(segInt(rm.atalhos), "playlist do Spotify", "playlists do Spotify"));
    if (segInt(rm.mensagens)) rmPartes.push(plural(segInt(rm.mensagens), "mensagem", "mensagens"));
    out.removidos = rmPartes.join(", ");
    return out;
  }

  /** Lê a lista de pendentes (só local). Chamada ao abrir as Configurações e depois de aprovar. */
  async function segLoadRemotos() {
    if (!(auth.supported && auth.local) || !pode("seguranca") || seg.remotosBusy || authLocked) return;
    seg.remotosBusy = true;
    try {
      const r = await getJSON("/api/seguranca/remotos", { timeout: 8000 });
      seg.remotos = r.ok && r.data.ok === true ? segRemotosParse(r.data) : null;
    } catch (e) {
      /* mantém o que já estava na tela */
    } finally {
      seg.remotosBusy = false;
    }
    renderSegRemotos();
  }

  function renderSegRemotos() {
    const r = seg.remotos;
    const sig = r ? JSON.stringify(r) : "";
    if (sig === seg.remotosSig) return;
    seg.remotosSig = sig;
    const total = r ? r.grupos.reduce((n, g) => n + g.itens.length, 0) : 0;
    segRemovidos.hidden = !(r && r.removidos);
    setText(segRemovidosText, r && r.removidos ? "Aparelhos da rede apagaram: " + r.removidos + "." : "");
    segRemotosEmpty.hidden = !r || total > 0;
    segRemotosHint.hidden = !r || total === 0;
    btnSegAprovarTudo.hidden = total === 0;
    segDesarmarTudo();
    if (!r) { segRemotos.replaceChildren(); return; }
    segRemotos.replaceChildren(...r.grupos.map((g) => {
      const box = mk("div", "seg__group");
      box.append(mk("p", "seg__group-title", g.titulo));
      const ul = mk("ul", "seg__list");
      for (const it of g.itens) {
        const li = mk("li", "seg__row");
        const main = mk("div", "seg__row-main");
        main.append(mk("span", "seg__row-title", it.nome));
        if (it.meta) main.append(mk("span", "seg__row-meta", it.meta));
        const b = mk("button", "btn btn--ghost", "Aprovar");
        b.type = "button";
        b.dataset.tipo = g.tipo;
        b.dataset.id = it.id;
        b.setAttribute("aria-label", "Aprovar: " + it.nome);
        li.append(main, b);
        ul.append(li);
      }
      box.append(ul);
      return box;
    }));
  }

  async function segAprovar(corpo, btn) {
    if (seg.busy) return;
    if (btn) btn.setAttribute("aria-disabled", "true");
    const r = await segPost("/api/seguranca/remotos/aprovar", corpo);
    if (r && r.ok) {
      const n = r.data && Number.isInteger(r.data.aprovados) ? r.data.aprovados : 1;
      toast(corpo.todos ? "Tudo aprovado." : n > 1 ? "Aprovado, junto com o que ele toca." : "Aprovado.", "success");
    } else if (r && r.status === 404) {
      showSegError("");
      toast("Esse item já não estava pendente. Atualizei a lista.", "info");
    }
    await segLoadRemotos();
    refreshLocalAuthInfo();
    for (const t of ["prog", "lib-lists", "mensagens", "sp-atalhos", "yt-state", "lib", "som-estado"]) scheduler.kick(t);
    if (btn) btn.removeAttribute("aria-disabled");
    if (document.activeElement === document.body && settingsDialog.open) {
      const next = segRemotos.querySelector("button[data-id]");
      (next || segTitle).focus({ preventScroll: true });
    }
  }

  btnSegRemovidos.addEventListener("click", () => {
    if (btnSegRemovidos.getAttribute("aria-disabled") === "true") return;
    segAprovar({ tipo: "removidos", id: "todos" }, btnSegRemovidos);
  });

  segRemotos.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-tipo][data-id]");
    if (!b || !segRemotos.contains(b) || b.getAttribute("aria-disabled") === "true") return;
    segAprovar({ tipo: b.dataset.tipo, id: b.dataset.id }, b);
  });

  // "Aprovar tudo" pede um segundo toque (4 s) para não ser acionado por engano
  function segDesarmarTudo() {
    if (seg.tudoTimer) { clearTimeout(seg.tudoTimer); seg.tudoTimer = 0; }
    btnSegAprovarTudo.textContent = "Aprovar tudo";
    btnSegAprovarTudo.classList.remove("is-confirm");
  }
  btnSegAprovarTudo.addEventListener("click", () => {
    if (btnSegAprovarTudo.getAttribute("aria-disabled") === "true") return;
    if (!btnSegAprovarTudo.classList.contains("is-confirm")) {
      btnSegAprovarTudo.textContent = "Toque de novo para aprovar tudo";
      btnSegAprovarTudo.classList.add("is-confirm");
      seg.tudoTimer = setTimeout(segDesarmarTudo, 4000);
      return;
    }
    segDesarmarTudo();
    segAprovar({ todos: true }, btnSegAprovarTudo);
  });

  // ---- Opções de revisão antes de trocar/remover o PIN ou desconectar os aparelhos ----
  const REV_OPCOES = [
    ["desativar_remotos", true, "Desativar os horários que aparelhos da rede criaram ou mudaram"],
    ["remover_remotos", false, "Apagar o que os aparelhos da rede criaram"],
    ["restaurar_mensagens", false, "Voltar as mensagens prontas ao padrão de fábrica"],
    ["limpar_fila", false, "Limpar a fila do Tocador"],
  ];

  function revBuild(host) {
    const ui = { count: mk("p", "rev__count"), note: mk("p", "hint"), inputs: {}, texts: {}, token: 0 };
    ui.note.hidden = true;
    host.append(ui.count, ui.note);
    for (const [chave, , rotulo] of REV_OPCOES) {
      const label = mk("label", "switch");
      const inp = document.createElement("input");
      inp.type = "checkbox";
      inp.className = "switch__input";
      inp.setAttribute("role", "switch");
      const track = mk("span", "switch__track");
      track.setAttribute("aria-hidden", "true");
      track.append(mk("span", "switch__thumb"));
      const txt = mk("span", "switch__text", rotulo);
      label.append(inp, track, txt);
      host.append(label);
      ui.inputs[chave] = inp;
      ui.texts[chave] = txt;
    }
    return ui;
  }
  const revUi = {
    revoke: revBuild($("revoke-rev")),
    disable: revBuild($("pin-disable-rev")),
    change: revBuild($("pin-change-rev")),
  };

  const revValores = (ui) => {
    const o = {};
    for (const [chave] of REV_OPCOES) o[chave] = ui.inputs[chave].checked === true;
    return o;
  };

  /** Zera as caixas para o padrão e mostra quantos itens de aparelhos da rede existem hoje. */
  async function revLoad(ui) {
    for (const [chave, padrao, rotulo] of REV_OPCOES) {
      ui.inputs[chave].checked = padrao;
      setText(ui.texts[chave], rotulo);
    }
    setText(ui.count, "Conferindo o que aparelhos da rede deixaram…");
    ui.note.hidden = true;
    const meu = ++ui.token;
    let texto = "Não consegui conferir o que aparelhos da rede deixaram.";
    let cont = null;
    let horCriados = 0;
    try {
      const r = await getJSON("/api/seguranca/remotos", { timeout: 8000 });
      if (r.ok && r.data.ok === true && r.data.pendentes && typeof r.data.pendentes === "object") {
        cont = r.data.pendentes;
        horCriados = (Array.isArray(r.data.horarios) ? r.data.horarios : []).filter((x) => x && x.criado_por === "remoto").length;
      }
    } catch (e) { /* mantém o texto de falha */ }
    if (meu !== ui.token) return;
    if (cont) {
      const h = segInt(cont.horarios), l = segInt(cont.listas), a = segInt(cont.atalhos), m = segInt(cont.mensagens);
      const partes = [];
      if (h) partes.push(plural(h, "horário", "horários"));
      if (l) partes.push(plural(l, "lista", "listas"));
      if (a) partes.push(plural(a, "playlist do Spotify", "playlists do Spotify"));
      if (m) partes.push(plural(m, "mensagem pronta", "mensagens prontas"));
      texto = partes.length ? "Aparelhos da rede deixaram: " + partes.join(", ") + "." : "Nenhum horário, lista, playlist ou mensagem de aparelhos da rede.";
      if (h) setText(ui.texts.desativar_remotos, REV_OPCOES[0][2] + " (" + h + ")");
      const criados = Number.isInteger(cont.apagaveis_pela_rede) ? segInt(cont.apagaveis_pela_rede)
        : Number.isInteger(cont.criados_pela_rede) ? segInt(cont.criados_pela_rede) : l + a + m;
      const mudados = segInt(cont.mudados_pela_rede);
      const mus = segInt(cont.musicas);
      const som = segInt(cont.som);
      setText(ui.texts.remover_remotos, REV_OPCOES[1][2] + " (" + criados + ")");
      const avisos = [];
      if (horCriados) avisos.push(horCriados === 1 ? "1 horário criado pela rede será desativado, não apagado" : horCriados + " horários criados pela rede serão desativados, não apagados");
      if (mudados) avisos.push(mudados === 1 ? "1 item seu foi mudado pela rede" : mudados + " itens seus foram mudados pela rede");
      if (mus) avisos.push(plural(mus, "música enviada pela rede", "músicas enviadas pela rede"));
      if (som) avisos.push("preferências do Som da loja mudadas pela rede");
      if (avisos.length) {
        setText(ui.note, avisos.join("; ") + (mudados || mus || som ? " — revise em Segurança. Itens seus, músicas e ajustes de som não são apagados." : "."));
        ui.note.hidden = false;
      }
      if (mus) partes.push(plural(mus, "música enviada", "músicas enviadas"));
      if (som) partes.push("ajustes do som");
      texto = partes.length ? "Aparelhos da rede deixaram: " + partes.join(", ") + "." : texto;
    }
    setText(ui.count, texto);
  }

  /** Resumo curto do resultado da revisão: {texto, kind} ou null (sem revisão na resposta). */
  function revisaoResumo(rev) {
    if (!rev || typeof rev !== "object") return null;
    if (rev.falhou === true) return { texto: "A mudança valeu, mas a revisão do que a rede deixou falhou. Confira em Segurança.", kind: "warn" };
    const n = (k) => segInt(rev[k]);
    const p = [];
    if (n("horarios_desativados")) p.push(plural(n("horarios_desativados"), "horário desativado", "horários desativados"));
    if (n("horarios_cancelados")) p.push(plural(n("horarios_cancelados"), "cancelado da fila", "cancelados da fila"));
    if (rev.parou_item === true) p.push("item que tocava foi parado");
    if (n("listas_removidas")) p.push(plural(n("listas_removidas"), "lista apagada", "listas apagadas"));
    if (n("atalhos_removidos")) p.push(plural(n("atalhos_removidos"), "playlist apagada", "playlists apagadas"));
    if (n("mensagens_removidas")) p.push(plural(n("mensagens_removidas"), "mensagem apagada", "mensagens apagadas"));
    if (rev.mensagens_restauradas === true || n("mensagens_restauradas")) p.push("mensagens de fábrica de volta");
    if (rev.fila_limpa === true) p.push("fila do Tocador limpa");
    return { texto: "Revisão: " + (p.length ? p.join(", ") : "nada para mudar") + ".", kind: p.length ? "success" : "info" };
  }

  /** Mostra o resumo da revisão num toast. Devolve true se mostrou algo (o aviso antigo não precisa aparecer). */
  function revisaoToast(rev) {
    const r = revisaoResumo(rev);
    if (!r) return false;
    toast(r.texto, r.kind, { duration: r.kind === "warn" ? 9000 : 8000 });
    return true;
  }

  /** Depois de uma revisão: relê o que a mudança pode ter afetado. */
  function revisaoAtualiza() {
    refreshLocalAuthInfo();
    segLoadRemotos();
    for (const t of ["prog", "lib-lists", "mensagens", "sp-atalhos", "yt-state"]) scheduler.kick(t);
  }

  // ---- Desconectar o Spotify (v2.7.1, só local) ----
  function showSpDiscError(text) {
    spDiscError.hidden = !text;
    setText(spDiscError, text || "");
  }
  btnSpDisc.addEventListener("click", () => {
    spDiscCreds.checked = false;
    showSpDiscError("");
    spDiscConfirm.hidden = false;
    playEnter(spDiscConfirm);
    btnSpDiscNo.focus();
  });
  btnSpDiscNo.addEventListener("click", () => {
    spDiscConfirm.hidden = true;
    btnSpDisc.focus();
  });
  btnSpDiscYes.addEventListener("click", async () => {
    if (btnSpDiscYes.getAttribute("aria-disabled") === "true") return;
    btnSpDiscYes.setAttribute("aria-disabled", "true");
    showSpDiscError("");
    try {
      const apagar = spDiscCreds.checked === true;
      const r = await postJSON("/api/spotify/desconectar", apagar ? { apagar_credenciais: true } : {}, { timeout: 10000 });
      if (r.ok && r.data.ok !== false) {
        spDiscConfirm.hidden = true;
        toast(apagar ? "Spotify desconectado. Client ID e Secret apagados." : "Spotify desconectado.", "success");
        if (apagar) {
          settingsClientId.value = "";
          settingsClientSecret.value = "";
          settingsClientSecret.placeholder = "cole o Client Secret aqui";
        }
        refreshSpotifyStatus();
        scheduler.kick("spotify-now");
        btnSpDisc.focus();
      } else if (r.status === 403) {
        showSpDiscError("Só dá para desconectar pelo computador da loja.");
      } else {
        showSpDiscError(typeof r.data.error === "string" && r.data.error ? r.data.error : "Não foi possível desconectar o Spotify.");
      }
    } catch (err) {
      if (err.name !== "AuthLockedError") showSpDiscError("Não foi possível falar com o servidor. Tente de novo.");
    } finally {
      btnSpDiscYes.removeAttribute("aria-disabled");
    }
  });

  for (const input of [pinNew, pinConfirm]) {
    input.addEventListener("input", () => {
      const clean = input.value.replace(/\D/g, "");
      if (clean !== input.value) input.value = clean;
      if (!pinError.hidden) showPinError("");
    });
  }

  /** Horários criados por aparelhos remotos seguem valendo depois de trocar o PIN / desconectar: avisa o dono para revisar. */
  function remoteProgNotice(data) {
    const n = Number.isInteger(data.programacao_remota) ? data.programacao_remota : 0;
    if (n <= 0) return;
    toast(n === 1 ? "Há 1 horário criado por um celular. Revise a Programação." : "Há " + n + " horários criados por celulares. Revise a Programação.", "warn", { duration: 9000 });
    setTimeout(() => scheduler.kick("prog"), 300);
  }

  /** Envia o novo PIN (string) ou null (desativar). Devolve true em sucesso. */
  async function sendPin(pin, successMessage, revisao) {
    if (netBusy) return false;
    netBusy = true;
    btnPinSave.classList.add("is-loading");
    btnPinSave.setAttribute("aria-disabled", "true");
    btnPinDisable.setAttribute("aria-disabled", "true");
    try {
      const { ok, data } = await postJSON("/api/auth/pin", Object.assign({ pin }, revisao || {}));
      if (ok && data.ok) {
        auth.pinConfigured = data.pin_configurado === true;
        resetNetForm();
        renderNetSection();
        toast(successMessage, "success");
        if (!revisaoToast(data.revisao)) remoteProgNotice(data);
        revisaoAtualiza();
        return true;
      }
      showPinError(typeof data.error === "string" && data.error ? data.error : "Não foi possível salvar o PIN.");
    } catch (err) {
      showPinError("Não foi possível falar com o servidor. Tente de novo.");
    } finally {
      netBusy = false;
      btnPinSave.classList.remove("is-loading");
      btnPinSave.removeAttribute("aria-disabled");
      btnPinDisable.removeAttribute("aria-disabled");
    }
    return false;
  }

  pinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (netBusy) return;
    const pin = pinNew.value;
    if (!PIN_RE.test(pin)) {
      showPinError("O PIN deve ter de 6 a 8 números.");
      pinNew.focus();
      return;
    }
    if (pin !== pinConfirm.value) {
      showPinError("Os dois PINs não são iguais.");
      pinConfirm.focus();
      return;
    }
    showPinError("");
    if (!auth.pinConfigured) { // primeiro PIN: ninguém da rede tinha acesso, não há o que revisar
      pinNew.value = ""; // limpa os campos assim que o envio começa
      pinConfirm.value = "";
      sendPin(pin, "PIN salvo. O acesso pela rede está liberado.");
      return;
    }
    // trocar o PIN derruba os aparelhos: mostra a confirmação com as opções de revisão ANTES de chamar
    revokeConfirm.hidden = true;
    pinDisableConfirm.hidden = true;
    pinChangeConfirm.hidden = false;
    playEnter(pinChangeConfirm);
    revLoad(revUi.change);
    btnPinChangeNo.focus();
  });
  btnPinChangeNo.addEventListener("click", () => {
    pinChangeConfirm.hidden = true;
    pinNew.focus();
  });
  btnPinChangeYes.addEventListener("click", async () => {
    if (netBusy) return;
    const pin = pinNew.value;
    if (!PIN_RE.test(pin) || pin !== pinConfirm.value) {
      pinChangeConfirm.hidden = true;
      showPinError(!PIN_RE.test(pin) ? "O PIN deve ter de 6 a 8 números." : "Os dois PINs não são iguais.");
      pinNew.focus();
      return;
    }
    const opcoes = revValores(revUi.change);
    pinNew.value = ""; // limpa os campos assim que o envio começa
    pinConfirm.value = "";
    const done = await sendPin(pin, "PIN salvo. Os outros aparelhos foram desconectados.", opcoes);
    if (!done) pinChangeConfirm.hidden = true;
  });

  btnPinDisable.addEventListener("click", () => {
    pinDisableConfirm.hidden = false;
    revokeConfirm.hidden = true;
    pinChangeConfirm.hidden = true;
    playEnter(pinDisableConfirm);
    revLoad(revUi.disable);
    btnPinDisableNo.focus();
  });
  btnPinDisableNo.addEventListener("click", () => {
    pinDisableConfirm.hidden = true;
    btnPinDisable.focus();
  });
  btnPinDisableYes.addEventListener("click", async () => {
    const done = await sendPin(null, "Acesso pela rede desativado.", revValores(revUi.disable));
    if (!done) pinDisableConfirm.hidden = true;
  });

  btnRevoke.addEventListener("click", () => {
    revokeConfirm.hidden = false;
    pinDisableConfirm.hidden = true;
    pinChangeConfirm.hidden = true;
    playEnter(revokeConfirm);
    if (!auth.modoContas) revLoad(revUi.revoke); // v2.8 (P2): em modo contas não há o que revisar
    btnRevokeNo.focus();
  });
  btnRevokeNo.addEventListener("click", () => {
    revokeConfirm.hidden = true;
    btnRevoke.focus();
  });
  btnRevokeYes.addEventListener("click", async () => {
    if (btnRevokeYes.getAttribute("aria-disabled") === "true") return;
    btnRevokeYes.setAttribute("aria-disabled", "true");
    try {
      // v2.8 (P2): em modo contas vai sem opções (todas desligadas no servidor; nenhum horário de gerente cai)
      const { ok, data } = await postJSON("/api/auth/revogar", auth.modoContas ? {} : revValores(revUi.revoke));
      if (ok && data.ok) {
        revokeConfirm.hidden = true;
        if (auth.modoContas) {
          // a sessão de quem revogou também caiu: o resumo vai para a tela de entrar (um toast sumiria com a porta)
          const rev = revisaoResumo(data.revisao);
          const extra = !rev ? "" : rev.kind === "info" ? "Nenhum horário, lista ou mensagem mudou." : rev.texto;
          boot({ aviso: ("Todos os aparelhos foram desconectados, inclusive este. " + extra).trim() });
          return;
        }
        toast("Todos os aparelhos foram desconectados.", "success");
        if (!revisaoToast(data.revisao)) remoteProgNotice(data);
        revisaoAtualiza();
        btnRevoke.focus();
      } else {
        showPinError(typeof data.error === "string" && data.error ? data.error : "Não foi possível desconectar os aparelhos.");
        revokeConfirm.hidden = true;
      }
    } catch (err) {
      showPinError("Não foi possível falar com o servidor. Tente de novo.");
      revokeConfirm.hidden = true;
    } finally {
      btnRevokeYes.removeAttribute("aria-disabled");
    }
  });

  /**
   * "Sair" de um aparelho remoto: apaga o histórico de anúncios (que pode ter nomes de clientes) e tudo o mais
   * que o painel guardou neste navegador. Só o tema (claro/escuro) fica, por não ter dado nenhum da loja.
   */
  function wipeBrowserData() {
    history = [];
    renderHistory(false);
    messageText.value = "";
    try {
      const keep = "proclamare_tema";
      const apagar = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k !== null && k !== keep) apagar.push(k);
      }
      for (const k of apagar) window.localStorage.removeItem(k);
    } catch (e) { /* localStorage indisponível */ }
    try { window.sessionStorage.clear(); } catch (e) { /* idem */ }
  }

  // v2.8 (revisão, rodada 4): o 429 "limite" do logout chega com o cookie JÁ apagado (e o servidor revoga mesmo assim
  // uma sessão que ainda valia): para o painel é "saiu". O recado lembra do "Sair de todos os aparelhos".
  const SAIU_COM_LIMITE_MSG = "Você saiu deste aparelho. Se acha que alguém copiou a sua sessão, entre de novo e use “Sair de todos os aparelhos”.";
  function logoutSaiu(r) {
    if (r.ok && r.data.ok !== false) return true;
    if (r.status === 429 && r.data.codigo === "limite") {
      toast(SAIU_COM_LIMITE_MSG, "info", { duration: 7000 });
      return true;
    }
    return false;
  }

  btnLogout.addEventListener("click", async () => {
    if (btnLogout.getAttribute("aria-disabled") === "true") return;
    btnLogout.setAttribute("aria-disabled", "true");
    try {
      const r = await postJSON("/api/auth/logout", {}, { auth: true, timeout: 8000 });
      if (!logoutSaiu(r)) throw new Error("logout recusado");
      wipeBrowserData(); // v2.7.1 (P23): só depois de sair de verdade; se falhar, os dados ficam e o erro aparece
      boot();
    } catch (err) {
      toast("Não foi possível sair agora. Tente de novo.", "error");
    } finally {
      btnLogout.removeAttribute("aria-disabled");
    }
  });

  /** Aviso discreto no PC da loja: sem PIN, o celular não consegue controlar. */
  function maybeShowPinHint() {
    if (!(auth.supported && auth.local && !auth.pinConfigured) || auth.modoContas) return; // v2.8: com contas não há PIN
    try {
      if (window.sessionStorage.getItem(PIN_HINT_KEY)) return;
      window.sessionStorage.setItem(PIN_HINT_KEY, "1");
    } catch (e) { /* sessionStorage indisponível: avisa assim mesmo */ }
    setTimeout(() => {
      toast("Defina um PIN para liberar o controle pelo celular.", "info", {
        duration: 12000,
        action: { label: "Definir PIN", onClick: () => openSettings("net") },
      });
    }, 1200);
  }

  /** Descobre quem somos (local/remoto, PIN) e abre a porta certa. */
  let booting = false;
  /** `opts.aviso` (v2.8): recado para a tela de entrar, se for ela que abrir (ex.: depois de "Sair de todos"). */
  async function boot(opts) {
    if (booting || shuttingDown) return; // evita boot/startApp duplicados (duplo clique, retry + logout)
    booting = true;
    btnGateRetry.setAttribute("aria-disabled", "true");
    btnGateContasRetry.setAttribute("aria-disabled", "true");
    btnLogout.setAttribute("aria-disabled", "true");
    try {
      await bootInner(opts || {});
    } finally {
      booting = false;
      btnGateRetry.removeAttribute("aria-disabled");
      btnGateContasRetry.removeAttribute("aria-disabled");
      btnLogout.removeAttribute("aria-disabled");
    }
  }

  /**
   * v2.8 (P5): o PC das caixas é compartilhado; o navegador não deve oferecer nem guardar a senha de ninguém. Lá a
   * tela de entrar e o "Trocar minha senha" ficam sem os nomes/autocompletes que acionam o gerenciador de senhas
   * (o "new-password" também impede o preenchimento automático de uma senha salva). Nos aparelhos pessoais fica o
   * padrão do HTML (username/current-password), que ajuda cada pessoa a entrar no próprio celular.
   */
  function ajustarCamposDeSenha() {
    const pc = auth.supported && auth.local;
    gateUser.setAttribute("autocomplete", pc ? "off" : "username");
    gateUser.setAttribute("name", pc ? "proclamare-pc-usuario" : "username");
    gatePass.setAttribute("autocomplete", pc ? "new-password" : "current-password");
    gatePass.setAttribute("name", pc ? "proclamare-pc-senha" : "password");
    senhaUsuario.setAttribute("autocomplete", pc ? "off" : "username");
    senhaUsuario.disabled = pc; // sem o usuário oculto, a senha nova não fica ligada a uma conta no navegador
    senhaAtual.setAttribute("autocomplete", pc ? "off" : "current-password");
    gatePcHint.hidden = !pc;
  }

  async function bootInner(opts) {
    fecharPorta(); // v2.8: o Tocador da loja que já tocava no PC das caixas não para (Sair, sessão vencida, retry)
    if (gateMode === "") showGate("boot");
    let st = null;
    let unreachable = false;
    try {
      const r = await getJSON("/api/auth/status", { auth: true, timeout: 6000 });
      if (r.ok && typeof r.data.local === "boolean") st = r.data;
      else if (r.status === 404) st = { legacy: true }; // servidor sem PIN: segue como antes
      else unreachable = true;
    } catch (err) {
      unreachable = true;
    }
    if (unreachable) {
      showGate("off", { unreachable: true });
      return;
    }
    auth.supported = !st.legacy;
    auth.loopbackSuspenso = !st.legacy && st.loopback_suspenso === true; // v2.7.1: túnel detectado, o PC também pede PIN
    auth.local = st.legacy ? true : st.local === true;
    auth.pinConfigured = !st.legacy && st.pin_configurado === true;
    auth.authenticated = st.legacy ? true : st.autenticado === true;
    // v2.5: só o PC do Proclamare recebe pode_desligar=true (o servidor recusa o resto de qualquer jeito)
    // v2.8: em modo contas, e só para quem pode desligar (gerente/ADM logados no PC das caixas)
    auth.podeDesligar = !st.legacy && st.local === true && st.pode_desligar === true;
    btnPower.hidden = !auth.podeDesligar;
    lerConta(st);
    renderConta();
    ajustarCamposDeSenha(); // v2.8 (P5)
    if (auth.local) readLocalAuthInfo(st);
    if (!st.legacy && st.contas_indisponivel === true) {
      // v2.8 (P7): as contas sumiram; ninguém entra (o Tocador do PC das caixas continua por trás do aviso)
      iniciarTocadorSemLogin();
      showGate("contas");
      return;
    }
    if (auth.modoContas) {
      // v2.8 (B6b): com contas o PC das caixas também entra com usuário e senha
      if (auth.authenticated && auth.conta) { enterApp(); return; }
      iniciarTocadorSemLogin(); // a aba Tocador do PC das caixas começa a tocar por trás da tela de entrar
      showGate("login", { notice: typeof opts.aviso === "string" ? opts.aviso : "" });
      return;
    }
    if (auth.local || auth.authenticated) enterApp();
    else if (!auth.pinConfigured) showGate("off", auth.loopbackSuspenso ? { tunnel: true } : undefined);
    else showGate("pin");
  }

  // ---- Conta logada e permissões (v2.8, Parte B) ----
  const PERFIL_NOMES = { adm: "Administrador", gerente: "Gerente", funcionario: "Funcionário" };
  const CAPACIDADES = ["anunciar", "mensagens_editar", "voz", "musica", "programacao", "historico_todos",
    "contas", "som", "seguranca", "spotify_config", "desligar", "aviso_volume", "voz_volume", "teste_caixas"]; // = contas.CAPACIDADES (lista fixa: o resto é ignorado)
  const USUARIO_RE = /^[a-z0-9._]{3,30}$/; // = contas.normalizar_usuario
  const SENHA_MIN = 8;
  const SENHA_MAX = 128;
  const NOME_MAX = 60; // = contas.NOME_MAX
  const FUNCAO_MAX = 40; // = contas.FUNCAO_MAX
  // v2.8 (P8): 400 {codigo:"fraca", campo:"senha"|"senha_nova"} = senha comum, repetida, em sequência ou com o nome.
  // O texto que aparece é o "error" do servidor; esta cópia (= server.MSG_SENHA_FRACA) só vale se ele faltar.
  const SENHA_FRACA_MSG = "Senha fácil demais de adivinhar. Evite senhas comuns (12345678, senha123, brasil2024), letras ou números repetidos ou em sequência (aaaaaaaa, abcdefgh) e o seu nome ou usuário.";
  /** Texto da senha fraca: o do servidor (cortado) ou a cópia acima. */
  function senhaFracaTexto(data) {
    return data && typeof data.error === "string" && data.error ? str(data.error, 300) : SENHA_FRACA_MSG;
  }
  /** Tamanho em code points (o len() do Python), não em unidades UTF-16 (um emoji conta 1, como no servidor). */
  const tamanho = (texto) => Array.from(texto).length;

  /** Lê modo, conta e permissões do /api/auth/status (só campos conhecidos; textos cortados no tamanho do contrato). */
  function lerConta(st) {
    auth.modoContas = !st.legacy && st.modo_contas === true;
    auth.precisaCriarAdm = !st.legacy && st.precisa_criar_adm === true && st.local === true && !auth.modoContas;
    auth.permissoesLidas = Array.isArray(st.permissoes);
    auth.permissoes = Array.isArray(st.permissoes) ? CAPACIDADES.filter((c) => st.permissoes.includes(c)) : [];
    const c = st.conta;
    auth.conta = auth.modoContas && c && typeof c === "object" && typeof c.id === "string" ? {
      id: c.id.slice(0, 64),
      usuario: str(c.usuario, 30),
      nome: str(c.nome, 60),
      funcao: str(c.funcao, 40),
      perfil: Object.prototype.hasOwnProperty.call(PERFIL_NOMES, c.perfil) ? c.perfil : "",
    } : null;
  }

  /** Iniciais do nome para o avatar (até 2 letras). */
  function iniciais(nome) {
    const partes = nome.trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return "";
    const a = Array.from(partes[0])[0] || "";
    const b = partes.length > 1 ? Array.from(partes[partes.length - 1])[0] || "" : "";
    return (a + b).toUpperCase();
  }

  /** Barra da conta no topo + o convite do 1º ADM (modo PIN, só no PC das caixas). */
  function renderConta() {
    const c = auth.modoContas ? auth.conta : null;
    contaBar.hidden = !c;
    if (c) {
      setText(contaAvatar, iniciais(c.nome || c.usuario));
      setText(contaNome, c.nome || c.usuario);
      const perfil = PERFIL_NOMES[c.perfil] || "";
      setText(contaFuncao, c.funcao && perfil && c.funcao.toLowerCase() !== perfil.toLowerCase() ? c.funcao + " · " + perfil : c.funcao || perfil);
      contaBar.title = (c.nome || "") + (c.usuario ? " (" + c.usuario + ")" : "");
      senhaUsuario.value = c.usuario;
    } else {
      senhaUsuario.value = "";
    }
    renderConvite();
  }

  const CONVITE_KEY = "proclamare_adm_convite"; // sessionStorage: "Agora não" vale até fechar o navegador
  function renderConvite() {
    let adiado = false;
    try { adiado = window.sessionStorage.getItem(CONVITE_KEY) === "1"; } catch (e) { /* sem sessionStorage */ }
    admConvite.hidden = !(auth.precisaCriarAdm && auth.local && !auth.modoContas) || adiado;
  }

  /**
   * Esconde o que o perfil não pode usar. `data-perm="a b"` = precisa de pelo menos uma das capacidades;
   * `data-perm-sem="a"` = aparece só para quem NÃO tem. Usa a classe "perm-off" (display:none !important), e não o
   * atributo hidden, para o código que liga/desliga `hidden` (ex.: Editar mensagens, Som da loja) não reexibir o que
   * o perfil não vê. `data-perm-manter` (painel Música): sai de vista mas continua renderizado, porque o player do
   * YouTube da aba Tocador não pode ir para display:none. Em modo PIN tudo aparece, como antes.
   */
  function aplicarPermissoes() {
    for (const el of document.querySelectorAll("[data-perm]")) {
      const ok = el.dataset.perm.split(/\s+/).filter(Boolean).some(pode);
      el.classList.toggle("perm-off", !ok);
      if (el.hasAttribute("data-perm-manter")) el.inert = !ok;
    }
    for (const el of document.querySelectorAll("[data-perm-sem]")) {
      el.classList.toggle("perm-off", pode(el.dataset.permSem));
    }
    // v2.8.4: volume do aviso. Em modo PIN pode() é sempre true, mas o servidor só aceita o PC das caixas (remoto = 403)
    avisoVolField.classList.toggle("perm-off", !podeAvisoVolume());
    vozVolField.classList.toggle("perm-off", !podeVozVolume()); // v2.8.5: idem, volume da voz
    panelEq.classList.toggle("perm-off", !podeVozVolume()); // v2.8.13: equalização (em modo PIN só o PC das caixas)
    tabEq.classList.toggle("perm-off", !podeVozVolume());
    $("travar-field").classList.toggle("perm-off", !podeVozVolume()); // v2.8.10: idem, trava da voz para gerentes
    testeRender(); // v2.8.10: tile do teste das caixas (ADM controla; os outros só veem a caixa de status tocando)
    vozHabilitar();
    // Abas do celular: só as do perfil; com uma aba só (funcionário) a barra some
    const abas = Array.from(tabbar.querySelectorAll("[data-value]")).filter((b) => !b.classList.contains("perm-off"));
    tabbar.classList.toggle("perm-off", abas.length <= 1);
    syncTabSemantics();
    if (!pode("musica") && !pode("programacao")) rootEl.dataset.soAnuncio = "1";
    else delete rootEl.dataset.soAnuncio;
    if ((activeTab === "music" && !pode("musica")) || (activeTab === "prog" && !pode("programacao")) || (activeTab === "eq" && !podeVozVolume())) {
      tabGroup.set("announce"); // chama setTab
    }
    contasAplicarPermissoes(); // v2.8 (B8): seção Contas (só modo contas) e o filtro de pessoa do histórico
  }

  /** 403 "sem_permissao" fora do esperado: relê o status (no máximo a cada 30 s) e reaplica as permissões. */
  let permissoesRelidoEm = -Infinity;
  let permissoesRelendo = false;
  async function permissoesReler() {
    if (permissoesRelendo || authLocked || performance.now() - permissoesRelidoEm < 30000) return;
    permissoesRelendo = true;
    permissoesRelidoEm = performance.now();
    try {
      const r = await getJSON("/api/auth/status", { auth: true, timeout: 6000 });
      if (!r.ok || typeof r.data.local !== "boolean" || authLocked) return;
      if (r.data.contas_indisponivel === true) { mostrarContasIndisponiveis(null); return; } // v2.8 (P7)
      if (r.data.modo_contas === true && r.data.autenticado !== true) {
        lockApp("pin_requerido", { codigo: "login_requerido" });
        return;
      }
      if (contaTrocou(r.data)) { trocarDePessoa(); return; } // nunca troca a identidade da tela em silêncio
      lerConta(r.data);
      auth.podeDesligar = r.data.local === true && r.data.pode_desligar === true;
      btnPower.hidden = !auth.podeDesligar;
      renderConta();
      aplicarPermissoes();
      renderNetSection();
      scheduler.refresh();
    } catch (e) {
      /* mantém o que já está na tela */
    } finally {
      permissoesRelendo = false;
    }
  }

  /**
   * PC das caixas (modo contas): a sessão vence após 5 min sem uso. Passado esse tempo sem clique/tecla, confere o
   * status (rota pública, não renova nada) e, se a sessão acabou, mostra a tela de entrar na hora, para a próxima
   * pessoa não encontrar o painel aberto com o nome de quem esqueceu de sair.
   */
  function conferirSessaoOciosa() {
    if (!(auth.modoContas && auth.local) || authLocked || performance.now() - ultimaAtividade < SESSAO_LOCAL_OCIOSA_MS) return undefined;
    return conferirConta();
  }

  /**
   * O cookie de sessão é do navegador inteiro: se outra aba entrou com outra conta (ou saiu), esta aba não pode
   * continuar mostrando o nome, as permissões e o texto da pessoa anterior enquanto o servidor grava os anúncios
   * no nome da nova. Compara o id da conta do status com o desta tela.
   */
  function contaTrocou(st) {
    return !!(auth.modoContas && auth.conta && st && st.modo_contas === true && st.autenticado === true
      && st.conta && typeof st.conta === "object" && st.conta.id !== auth.conta.id);
  }

  /** Outra conta assumiu o navegador: relê tudo (boot -> enterApp -> limparDaPessoaAnterior some o texto antigo). */
  function trocarDePessoa() {
    limparComposerEHistorico(); // já agora: o fade da porta não mostra o que a anterior digitou
    boot();
  }

  /**
   * Confere quem está logado (rota pública /api/auth/status, não renova nada). Roda depois de 5 min sem uso no PC das
   * caixas, ao voltar para a aba e quando outra aba do mesmo navegador entra ou sai (evento "storage").
   * Sessão caiu -> tela de entrar; outra conta -> boot; na tela de entrar e outra aba entrou -> boot (entra junto).
   */
  let contaConferindo = false;
  async function conferirConta() {
    if (contaConferindo || shuttingDown || booting) return;
    contaConferindo = true;
    try {
      const r = await getJSON("/api/auth/status", { auth: true, timeout: 5000 });
      if (!r.ok || typeof r.data.local !== "boolean") return;
      const d = r.data;
      if (authLocked) {
        if (gateMode === "login" && d.modo_contas === true && d.autenticado === true) boot();
        // v2.8 (P7): alguém restaurou as contas (conferido só ao voltar para a aba / outra aba mexer: sem laço)
        else if (gateMode === "contas" && d.contas_indisponivel !== true) boot();
        return;
      }
      if (d.contas_indisponivel === true) { mostrarContasIndisponiveis(null); return; } // v2.8 (P7)
      if (d.modo_contas === true && !auth.modoContas) { boot(); return; } // criaram o 1º ADM em outra aba
      if (!auth.modoContas) return;
      if (d.autenticado !== true) lockApp("pin_requerido", { codigo: "login_requerido" });
      else if (contaTrocou(d)) trocarDePessoa();
    } catch (e) {
      /* sem resposta: a próxima sondagem decide */
    } finally {
      contaConferindo = false;
    }
  }

  // Outra aba deste navegador gravou/apagou a conta (entrou, trocou de pessoa ou saiu): confere já.
  window.addEventListener("storage", (e) => {
    try {
      if (e.storageArea !== window.localStorage) return;
      if (e.key === LS.conta || e.key === null) conferirConta();
    } catch (err) { /* localStorage indisponível: as outras conferências cobrem */ }
  });

  /** Esquece o que a pessoa digitou e o histórico local de anúncios (PC das caixas, que é compartilhado). */
  function limparComposerEHistorico() {
    messageText.value = "";
    updateCounter();
    history = [];
    store.remove(LS.history);
    renderHistory(false);
    contasHistLimpar(); // v2.8 (B8): contas e histórico de anúncios da pessoa anterior
  }

  /** Outra pessoa entrou neste navegador: some o que a anterior digitou e o histórico local dela. */
  function limparDaPessoaAnterior() {
    if (!auth.conta) return;
    const salvo = store.get(LS.conta);
    const anterior = contaUltima || salvo;
    // Sem conta anterior = 1º login de conta neste navegador: o histórico local do modo PIN não pode vazar para ela.
    if (!anterior || anterior !== auth.conta.id) limparComposerEHistorico();
    contaUltima = auth.conta.id;
    if (salvo !== auth.conta.id) store.set(LS.conta, auth.conta.id);
  }

  // ---- Sair (v2.8) ----
  /**
   * Depois de "Sair" ou "Sair de todos os aparelhos". PC das caixas (compartilhado): some o que esta pessoa digitou
   * e o histórico local; o modo Tocador, a fonte de música e o tema ficam (são da loja). Aparelho da rede: como o
   * "Sair" do PIN (fica só o tema).
   */
  function limparAoSair() {
    if (auth.local) limparComposerEHistorico();
    else wipeBrowserData();
    store.remove(LS.conta); // as outras abas deste navegador recebem o evento "storage" e conferem a sessão
    gateUser.value = "";
    contaUltima = null;
  }

  btnContaSair.addEventListener("click", async () => {
    if (btnContaSair.getAttribute("aria-disabled") === "true") return;
    btnContaSair.setAttribute("aria-disabled", "true");
    btnContaSair.classList.add("is-loading");
    try {
      const r = await postJSON("/api/auth/logout", {}, { auth: true, timeout: 8000 });
      if (!logoutSaiu(r)) throw new Error("logout recusado");
      limparAoSair();
      boot();
    } catch (err) {
      toast("Não foi possível sair agora. Tente de novo.", "error");
    } finally {
      btnContaSair.removeAttribute("aria-disabled");
      btnContaSair.classList.remove("is-loading");
    }
  });

  // ---- Sair de todos os aparelhos (v2.8, P4): POST /api/conta/sair-de-todos {} ----
  // 200 {ok} + cookie apagado: TODAS as sessões desta conta caíram (inclusive esta) -> tela de entrar com o recado.
  // 409 modo_pin / 403 sem_permissao (sessão já velha) / 429 limite / 400: o "error" do servidor no diálogo.
  let todosBusy = false;

  function showTodosError(text) {
    todosError.hidden = !text;
    setText(todosError, text || "");
  }

  function openTodosDialog() {
    if (!auth.modoContas || !auth.conta || authLocked || todosDialog.open || shuttingDown) return;
    showTodosError("");
    todosDialog.showModal();
    btnTodosCancel.focus(); // o padrão seguro é NÃO sair
  }

  function closeTodosDialog() {
    if (todosBusy) return;
    closeDialogAnimated(todosDialog);
  }

  btnContaTodos.addEventListener("click", openTodosDialog);
  btnTodosCancel.addEventListener("click", closeTodosDialog);
  todosDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeTodosDialog(); });
  onBackdropClick(todosDialog, closeTodosDialog);

  btnTodosConfirm.addEventListener("click", async () => {
    if (todosBusy || !auth.conta) return;
    todosBusy = true;
    showTodosError("");
    btnTodosConfirm.classList.add("is-loading");
    btnTodosConfirm.setAttribute("aria-disabled", "true");
    btnTodosCancel.setAttribute("aria-disabled", "true");
    try {
      const r = await postJSON("/api/conta/sair-de-todos", {}, { timeout: 10000 });
      if (r.ok && r.data.ok === true) {
        todosBusy = false;
        if (todosDialog.open) todosDialog.close();
        limparAoSair();
        boot({ aviso: "A sua conta saiu de todos os aparelhos. Entre de novo para continuar." });
        return;
      }
      if (authLocked) return; // 401: request() já fechou a porta (tela de entrar)
      const erro = typeof r.data.error === "string" && r.data.error ? str(r.data.error, 200) : "";
      if (r.status === 429) showTodosError(erro || "Muitos pedidos seguidos. Aguarde um minuto.");
      else showTodosError(erro || "Não foi possível sair dos aparelhos agora. Tente de novo.");
    } catch (err) {
      if (err.name !== "AuthLockedError") showTodosError("Não foi possível falar com o servidor. Tente de novo.");
    } finally {
      todosBusy = false;
      btnTodosConfirm.classList.remove("is-loading");
      btnTodosConfirm.removeAttribute("aria-disabled");
      btnTodosCancel.removeAttribute("aria-disabled");
    }
  });

  // ---- Trocar minha senha (v2.8): POST /api/conta/senha {senha_atual, senha_nova} ----
  let senhaBusy = false;
  const SENHA_MOTIVOS = {
    tamanho: "A senha nova precisa ter de 8 a 128 caracteres.",
    igual_usuario: "A senha nova não pode ser igual ao usuário.",
    mesma_senha: "A senha nova precisa ser diferente da atual.",
    caractere: "A senha nova tem um caractere que não é aceito.",
  };

  function showSenhaError(text, campo) {
    senhaError.hidden = !text;
    setText(senhaError, text || "");
    for (const el of [senhaAtual, senhaNova, senhaNova2]) el.removeAttribute("aria-invalid");
    if (campo) { campo.setAttribute("aria-invalid", "true"); campo.focus(); }
  }

  function limparSenhaForm() {
    senhaAtual.value = "";
    senhaNova.value = "";
    senhaNova2.value = "";
    showSenhaError("");
  }

  function openSenhaDialog() {
    if (!auth.modoContas || !auth.conta || authLocked || senhaDialog.open) return;
    limparSenhaForm();
    senhaUsuario.value = auth.conta.usuario;
    senhaDialog.showModal();
    senhaAtual.focus();
  }

  function closeSenhaDialog() {
    if (senhaBusy) return;
    limparSenhaForm();
    closeDialogAnimated(senhaDialog);
  }

  btnContaSenha.addEventListener("click", openSenhaDialog);
  btnSenhaCancel.addEventListener("click", closeSenhaDialog);
  senhaDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeSenhaDialog(); });
  onBackdropClick(senhaDialog, closeSenhaDialog);
  senhaDialog.addEventListener("close", limparSenhaForm); // a senha nunca fica num diálogo fechado

  senhaForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (senhaBusy || !auth.conta) return;
    const atual = senhaAtual.value;
    const nova = senhaNova.value;
    if (!atual) return showSenhaError("Digite a sua senha atual.", senhaAtual);
    if (tamanho(nova) < SENHA_MIN || tamanho(nova) > SENHA_MAX) return showSenhaError(SENHA_MOTIVOS.tamanho, senhaNova);
    if (nova.trim().toLowerCase() === auth.conta.usuario) return showSenhaError(SENHA_MOTIVOS.igual_usuario, senhaNova);
    if (nova === atual) return showSenhaError(SENHA_MOTIVOS.mesma_senha, senhaNova);
    if (nova !== senhaNova2.value) return showSenhaError("As duas senhas novas não são iguais.", senhaNova2);
    showSenhaError("");
    senhaBusy = true;
    btnSenhaSave.classList.add("is-loading");
    btnSenhaSave.setAttribute("aria-disabled", "true");
    try {
      const { ok, status, data } = await postJSON("/api/conta/senha", { senha_atual: atual, senha_nova: nova }, { timeout: 15000 });
      if (ok && data.ok) {
        senhaBusy = false;
        closeSenhaDialog();
        toast("Senha trocada. Os outros aparelhos com a sua conta saíram.", "success");
        return;
      }
      const erro = typeof data.error === "string" && data.error ? str(data.error, 200) : "";
      if (status === 400 && data.campo === "senha_atual") {
        senhaAtual.value = "";
        showSenhaError(data.codigo === "senha_errada" ? "A senha atual está incorreta." : erro || "Confira a senha atual.", senhaAtual);
      } else if (status === 400 && data.campo === "senha_nova" && data.codigo === "fraca") {
        senhaNova.value = ""; // v2.8 (P8): senha fácil demais; as duas novas saem do formulário
        senhaNova2.value = "";
        showSenhaError(senhaFracaTexto(data), senhaNova);
      } else if (status === 400 && data.campo === "senha_nova") {
        showSenhaError(SENHA_MOTIVOS[data.codigo] || erro || "Senha nova inválida.", senhaNova);
      } else if (status === 429) {
        showSenhaError(erro || "Muitas tentativas. Espere um pouco e tente de novo.");
      } else if (status !== 401 || !authLocked) { // 401 com a porta já fechada (request -> lockApp): nada a mostrar
        showSenhaError(erro || "Não foi possível trocar a senha. Tente de novo.");
      }
    } catch (err) {
      if (err.name !== "AuthLockedError") showSenhaError("Não foi possível falar com o servidor. Tente de novo.");
    } finally {
      senhaBusy = false;
      btnSenhaSave.classList.remove("is-loading");
      btnSenhaSave.removeAttribute("aria-disabled");
    }
  });

  // ---- Criar a conta de administrador (v2.8, modo PIN, só no PC das caixas) ----
  // POST /api/auth/primeiro-adm {usuario, nome, funcao, senha} -> 201 {ok, conta, permissoes} + sessão do PC.
  // Depois disso o PIN deixa de valer: o painel relê o status e já entra como o novo ADM.
  let admBusy = false;
  const ADM_CAMPOS = { nome: admNome, funcao: admFuncao, usuario: admUsuario, senha: admSenha };
  const ADM_MOTIVOS = {
    usuario: "Use de 3 a 30 letras minúsculas, números, ponto ou sublinhado (sem espaços nem acentos).",
    nome: "Digite o seu nome (até 60 caracteres, numa linha só).",
    funcao: "Digite a sua função (até 40 caracteres, numa linha só).",
    senha: "A senha precisa ter de 8 a 128 caracteres.",
  };

  function showAdmError(text, campo) {
    admError.hidden = !text;
    setText(admError, text || "");
    for (const el of [admNome, admFuncao, admUsuario, admSenha, admSenha2]) el.removeAttribute("aria-invalid");
    if (campo) { campo.setAttribute("aria-invalid", "true"); campo.focus(); }
  }

  function limparAdmSenhas() {
    admSenha.value = "";
    admSenha2.value = "";
  }

  function openAdmDialog() {
    if (!(auth.precisaCriarAdm && auth.local && !auth.modoContas) || authLocked || admDialog.open || shuttingDown) return;
    if (settingsDialog.open) closeSettings();
    showAdmError("");
    limparAdmSenhas();
    admDialog.showModal();
    (admNome.value ? admUsuario : admNome).focus();
  }

  function closeAdmDialog() {
    if (admBusy) return;
    limparAdmSenhas();
    closeDialogAnimated(admDialog);
  }

  btnAdmConvite.addEventListener("click", openAdmDialog);
  btnNetCriarAdm.addEventListener("click", openAdmDialog);
  btnAdmConviteDepois.addEventListener("click", () => {
    try { window.sessionStorage.setItem(CONVITE_KEY, "1"); } catch (e) { /* sem sessionStorage: some só agora */ }
    admConvite.hidden = true;
    toast("Quando quiser, crie a conta em Configurações → Acesso pela rede.", "info", { duration: 6000 });
  });
  btnAdmCancel.addEventListener("click", closeAdmDialog);
  admDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeAdmDialog(); });
  onBackdropClick(admDialog, closeAdmDialog);
  admDialog.addEventListener("close", limparAdmSenhas);

  admForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (admBusy) return;
    const nome = cleanMsgText(admNome.value, false);
    const funcao = cleanMsgText(admFuncao.value, false);
    const usuario = admUsuario.value.trim().toLowerCase();
    const senha = admSenha.value;
    if (!nome || tamanho(nome) > NOME_MAX) return showAdmError(ADM_MOTIVOS.nome, admNome);
    if (!funcao || tamanho(funcao) > FUNCAO_MAX) return showAdmError(ADM_MOTIVOS.funcao, admFuncao);
    if (!USUARIO_RE.test(usuario)) return showAdmError(ADM_MOTIVOS.usuario, admUsuario);
    if (tamanho(senha) < SENHA_MIN || tamanho(senha) > SENHA_MAX) return showAdmError(ADM_MOTIVOS.senha, admSenha);
    if (senha.trim().toLowerCase() === usuario) return showAdmError("A senha não pode ser igual ao usuário.", admSenha);
    if (senha !== admSenha2.value) return showAdmError("As duas senhas não são iguais.", admSenha2);
    showAdmError("");
    admBusy = true;
    btnAdmSave.classList.add("is-loading");
    btnAdmSave.setAttribute("aria-disabled", "true");
    try {
      const { status, data } = await postJSON("/api/auth/primeiro-adm", { usuario, nome, funcao, senha }, { auth: true, timeout: 20000 });
      if (status === 201 && data.ok) {
        admBusy = false;
        limparAdmSenhas();
        admNome.value = "";
        admFuncao.value = "";
        admUsuario.value = "";
        if (admDialog.open) admDialog.close();
        gateUser.value = usuario;
        // já entra como o novo ADM (o servidor abriu a sessão do PC); a tela de entrar volta após 5 min sem uso
        boot();
        setTimeout(() => toast("Conta de administrador criada. Agora cada pessoa entra com o próprio usuário.", "success", { duration: 7000 }), 800);
        return;
      }
      const erro = typeof data.error === "string" && data.error ? str(data.error, 200) : "";
      if (status === 409 && data.codigo === "ja_existe") {
        admBusy = false;
        if (admDialog.open) admDialog.close();
        boot(); // outra aba criou antes: a tela de entrar aparece
      } else if ((status === 400 || status === 409) && typeof data.campo === "string" && Object.prototype.hasOwnProperty.call(ADM_CAMPOS, data.campo)) {
        if (data.campo === "senha") limparAdmSenhas(); // senha recusada (v2.8 P8: inclusive a fácil demais)
        const motivo = data.codigo === "usuario_repetido" ? "Esse usuário já existe."
          : data.campo === "senha" && data.codigo === "igual_usuario" ? "A senha não pode ser igual ao usuário."
          : data.campo === "senha" && data.codigo === "fraca" ? senhaFracaTexto(data)
          : ADM_MOTIVOS[data.campo];
        showAdmError(motivo || erro || "Confira os campos.", ADM_CAMPOS[data.campo]);
      } else if (status === 429) {
        showAdmError(erro || "Muitas tentativas. Espere um minuto e tente de novo.");
      } else if (status === 403) {
        showAdmError(erro || "A conta de administrador só pode ser criada no computador da loja.");
      } else {
        showAdmError(erro || "Não foi possível criar a conta. Tente de novo.");
      }
    } catch (err) {
      showAdmError("Não foi possível falar com o servidor. Tente de novo.");
    } finally {
      admBusy = false;
      btnAdmSave.classList.remove("is-loading");
      btnAdmSave.removeAttribute("aria-disabled");
    }
  });

  // ======================================================================
  // 17d. Contas (em Configurações) e Histórico de anúncios (v2.8 B8)
  // ======================================================================
  // GET  /api/contas            -> {ok, versao, contas:[{id, usuario, nome, funcao, perfil, ativa, versao, …, pode_editar}]}
  // POST /api/contas            {usuario, nome, funcao, perfil, senha} -> 201 {ok, conta}
  // POST /api/contas/<id>       {versao, nome?, funcao?, perfil?, ativa?, senha?} -> {ok, conta}
  // Erros: {ok:false, error, codigo, campo?}. Quem decide é o servidor (hierarquia, própria conta, último ADM, versão):
  // a tela só esconde o que o perfil não pode e, no resto, mostra o "error" do servidor. Sem sondagem: a lista é lida
  // ao abrir as Configurações, em "Atualizar" e depois de cada mudança.
  const CONTAS_MAX = 50; // = contas.CONTAS_MAX
  const CONTA_ID_RE = /^[0-9a-f]{8}$/; // = server._CONTA_ID_RE
  const PERFIS = ["funcionario", "gerente", "adm"]; // ordem do select (do menor para o maior)
  // = contas.pode_gerenciar: o ADM gerencia todos os perfis; o gerente, só funcionários; o funcionário, ninguém
  const PERFIS_GERENCIAVEIS = { adm: ["funcionario", "gerente", "adm"], gerente: ["funcionario"], funcionario: [] };
  const PERFIL_DESCRICAO = {
    funcionario: "Só faz anúncios e usa as mensagens prontas. Vê só o próprio histórico.",
    gerente: "Tudo, menos saídas de som, segurança e a conexão do Spotify. Cria e edita contas de funcionário.",
    adm: "Pode tudo, inclusive criar e editar gerentes e outros administradores.",
  };
  const CONTA_VERSAO_MUDOU_MSG = "Outra pessoa alterou esta conta; confira e tente de novo.";
  const CONTAS_SEM_REDE_MSG = "Não foi possível falar com o servidor. Tente de novo.";
  const CONTAS_BUSCA_A_PARTIR = 9; // a busca aparece com 9 contas ou mais

  const ct = {
    lista: [], // contas saneadas (contaLimpa)
    carregada: false,
    carregando: null, // Promise da leitura em curso
    erro: "",
    seq: 0, // sobe quando a pessoa muda: respostas atrasadas da anterior são descartadas
    modo: "", // "nova" | "editar"
    editando: null, // cópia da conta aberta no diálogo (com a versão vista)
    busy: false,
  };

  /** Texto de erro do servidor (cortado), ou "". */
  function msgDoServidor(data) {
    return data && typeof data.error === "string" && data.error ? str(data.error, 200) : "";
  }

  /** Conta como a tela usa: só campos conhecidos, textos cortados (o tamanho em code points cabe no dobro). */
  function contaLimpa(c) {
    if (!c || typeof c !== "object" || typeof c.id !== "string" || !CONTA_ID_RE.test(c.id)) return null;
    if (!PERFIS.includes(c.perfil) || !Number.isInteger(c.versao) || c.versao < 1) return null;
    return {
      id: c.id,
      usuario: str(c.usuario, 30),
      nome: str(c.nome, NOME_MAX * 2),
      funcao: str(c.funcao, FUNCAO_MAX * 2),
      perfil: c.perfil,
      ativa: c.ativa === true,
      versao: c.versao,
      podeEditar: c.pode_editar === true,
    };
  }

  const ehPropria = (c) => !!(auth.conta && c && c.id === auth.conta.id);
  const contaRotulo = (c) => (c && (c.nome || c.usuario)) || "a pessoa";
  const contaUrl = (id) => "/api/contas/" + encodeURIComponent(id);
  /** Perfis que a pessoa logada pode dar a uma conta (espelho de contas.pode_gerenciar). */
  const perfisPermitidos = () => (auth.conta && PERFIS_GERENCIAVEIS[auth.conta.perfil]) || [];
  const contasVisiveis = () => auth.modoContas && pode("contas") && !!auth.conta;
  /** Minúsculas e sem acento, para a busca. */
  const semAcento = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  function showContasError(text) {
    contasError.hidden = !text;
    setText(contasError, text || "");
  }

  /** Recado da última ação (role="status"): "Conta de Maria criada." etc. */
  function contaAvisar(text, erro) {
    contasError.dataset.daLista = "";
    if (erro) {
      setText(contasStatus, "");
      showContasError(text);
    } else {
      showContasError("");
      setText(contasStatus, text || "");
    }
  }

  /**
   * Lê a lista de contas (uma leitura por vez). Devolve true se leu. `opts.forcar`: se já há uma leitura em curso
   * (que pode ter começado ANTES de uma gravação de outra pessoa), espera ela e faz um GET novo depois.
   */
  function contasCarregar(opts) {
    if (!contasVisiveis() || authLocked) return Promise.resolve(false);
    if (ct.carregando) {
      if (!(opts && opts.forcar)) return ct.carregando;
      const seq = ct.seq;
      return ct.carregando.then(() => (seq === ct.seq ? contasCarregar() : false));
    }
    const seq = ct.seq;
    if (!ct.carregada) contasLoading.hidden = false;
    btnContasAtualizar.classList.add("is-loading");
    btnContasAtualizar.setAttribute("aria-disabled", "true");
    ct.carregando = (async () => {
      try {
        const { ok, status, data } = await getJSON("/api/contas", { timeout: 8000 });
        if (seq !== ct.seq) return false;
        if (ok && data.ok && Array.isArray(data.contas)) {
          ct.lista = data.contas.slice(0, CONTAS_MAX * 2).map(contaLimpa).filter(Boolean);
          ct.carregada = true;
          ct.erro = "";
          return true;
        }
        if (status !== 401 || !authLocked) ct.erro = msgDoServidor(data) || "Não foi possível carregar as contas. Toque em Atualizar.";
        return false;
      } catch (err) {
        if (seq === ct.seq && err.name !== "AuthLockedError") ct.erro = "Não foi possível carregar as contas. Toque em Atualizar.";
        return false;
      } finally {
        if (seq === ct.seq) {
          ct.carregando = null;
          contasLoading.hidden = true;
          btnContasAtualizar.classList.remove("is-loading");
          btnContasAtualizar.removeAttribute("aria-disabled");
          contasRender();
          histPreencherPessoas();
        }
      }
    })();
    return ct.carregando;
  }

  /** Ativas primeiro; depois ADM, gerente, funcionário; depois pelo nome. */
  function contasOrdenadas() {
    return ct.lista.slice().sort((a, b) => (a.ativa === b.ativa ? 0 : a.ativa ? -1 : 1)
      || PERFIS.indexOf(b.perfil) - PERFIS.indexOf(a.perfil)
      || contaRotulo(a).localeCompare(contaRotulo(b), "pt-BR", { sensitivity: "base" }));
  }

  function contasRender() {
    const total = ct.lista.length;
    const ativas = ct.lista.filter((c) => c.ativa).length;
    setText(contasCount, ct.carregada ? total + " de " + CONTAS_MAX + (total !== ativas ? " · " + plural(ativas, "ativa", "ativas") : "") : "");
    contasBuscaField.hidden = total < CONTAS_BUSCA_A_PARTIR;
    if (contasBuscaField.hidden && contasBusca.value) contasBusca.value = "";
    const termo = semAcento(contasBusca.value.trim());
    const visiveis = contasOrdenadas().filter((c) => !termo || semAcento(c.nome + " " + c.funcao + " " + c.usuario).includes(termo));
    const frag = document.createDocumentFragment();
    for (const c of visiveis) frag.appendChild(contaLinha(c));
    contasList.replaceChildren(frag);
    contasEmpty.hidden = !(ct.carregada && !visiveis.length);
    setText(contasEmpty, termo ? "Nenhuma conta com esse nome, função ou usuário." : "Nenhuma conta.");
    // o erro de leitura da lista some sozinho quando a lista volta; o de uma ação fica até a próxima
    if (ct.erro) {
      showContasError(ct.erro);
      contasError.dataset.daLista = "1";
    } else if (contasError.dataset.daLista === "1") {
      showContasError("");
      contasError.dataset.daLista = "";
    }
    btnContaNova.hidden = !perfisPermitidos().length;
  }

  /** Uma linha da lista: avatar, nome (+ "Você"), função · usuário, perfil, "Desativada" e o botão Editar. */
  function contaLinha(c) {
    const propria = ehPropria(c);
    const li = mk("li", "crow" + (c.ativa ? "" : " is-off"));
    li.dataset.id = c.id;
    const av = mk("span", "crow__avatar", iniciais(contaRotulo(c)));
    av.setAttribute("aria-hidden", "true");
    const main = mk("div", "crow__main");
    const top = mk("p", "crow__top");
    top.appendChild(mk("span", "crow__nome", contaRotulo(c)));
    if (propria) top.appendChild(mk("span", "badge badge--info", "Você"));
    const sub = mk("p", "crow__sub", [c.funcao, c.usuario].filter(Boolean).join(" · "));
    const badges = mk("p", "crow__badges");
    badges.appendChild(mk("span", "badge" + (c.perfil === "funcionario" ? "" : " badge--info"), PERFIL_NOMES[c.perfil]));
    if (!c.ativa) badges.appendChild(mk("span", "badge badge--warn", "Desativada"));
    main.append(top, sub, badges);
    if (propria) main.appendChild(mk("p", "crow__note", "A sua senha muda em “Trocar minha senha” (a chave, no topo)."));
    li.append(av, main);
    // o servidor diz quem pode ser editado (pode_editar: hierarquia e nunca a própria conta)
    if (c.podeEditar && !propria) {
      li.appendChild(mkBtn("btn btn--ghost btn--sm crow__edit", "editar", "edit", "Editar a conta de " + contaRotulo(c), "Editar"));
    }
    return li;
  }

  contasList.addEventListener("click", (e) => {
    const btn = e.target.closest('button[data-act="editar"]');
    if (!btn || !contasList.contains(btn)) return;
    const li = btn.closest("li[data-id]");
    const c = li && ct.lista.find((x) => x.id === li.dataset.id);
    if (c) openContaDialog("editar", c);
  });
  contasBusca.addEventListener("input", () => contasRender());
  btnContasAtualizar.addEventListener("click", () => {
    if (btnContasAtualizar.getAttribute("aria-disabled") === "true") return;
    contaAvisar("");
    contasCarregar();
  });
  btnContaNova.addEventListener("click", () => openContaDialog("nova", null));

  /** Configurações abriram: relê a lista de contas. */
  function contasAoAbrirSettings() {
    contasSection.hidden = !auth.modoContas;
    if (!contasVisiveis()) return;
    contaAvisar("");
    contasRender();
    contasCarregar();
  }

  // ---- Diálogo "Nova conta" / "Editar conta" ----
  const CF_CAMPOS = { nome: cfNome, funcao: cfFuncao, usuario: cfUsuario, perfil: cfPerfil, senha: cfSenha };

  /** Texto para um campo recusado (codigo = motivo do servidor ou o código do erro; data = a resposta, se houver). */
  function contaMotivo(campo, codigo, data) {
    if (campo === "nome") return codigo === "caractere" ? "O nome tem um caractere que não é aceito." : "Digite o nome (até " + NOME_MAX + " caracteres, numa linha só).";
    if (campo === "funcao") return codigo === "caractere" ? "A função tem um caractere que não é aceito." : "Digite a função (até " + FUNCAO_MAX + " caracteres, numa linha só).";
    if (campo === "usuario") return codigo === "usuario_repetido" ? "Esse usuário já existe. Escolha outro." : ADM_MOTIVOS.usuario;
    if (campo === "perfil") return "Escolha um perfil da lista.";
    if (campo === "senha") {
      if (codigo === "igual_usuario") return "A senha não pode ser igual ao usuário.";
      if (codigo === "fraca") return senhaFracaTexto(data); // v2.8 (P8): o texto do servidor
      if (codigo === "caractere") return "A senha tem um caractere que não é aceito.";
      return "A senha precisa ter de " + SENHA_MIN + " a " + SENHA_MAX + " caracteres.";
    }
    return "";
  }

  function showCfError(text, campo) {
    cfError.hidden = !text;
    setText(cfError, text || "");
    for (const el of [cfNome, cfFuncao, cfUsuario, cfPerfil, cfSenha, cfSenha2]) el.removeAttribute("aria-invalid");
    if (campo) { campo.setAttribute("aria-invalid", "true"); campo.focus(); }
  }

  function limparCfSenhas() {
    cfSenha.value = "";
    cfSenha2.value = "";
  }

  /** O select de perfil só tem o que a pessoa logada pode dar (o gerente: só Funcionário). */
  function cfMontarPerfis(atual) {
    const lista = perfisPermitidos().slice();
    if (atual && !lista.includes(atual)) lista.push(atual); // não acontece (pode_editar), mas o valor atual não some
    const frag = document.createDocumentFragment();
    for (const p of PERFIS) if (lista.includes(p)) frag.appendChild(new Option(PERFIL_NOMES[p], p));
    cfPerfil.replaceChildren(frag);
    cfPerfil.value = atual && lista.includes(atual) ? atual : lista[0] || "";
    cfPerfilDescrever();
  }

  function cfPerfilDescrever() {
    let t = PERFIL_DESCRICAO[cfPerfil.value] || "";
    if (perfisPermitidos().length === 1) t = "Como gerente, você cria e edita só contas de funcionário. " + t;
    if (ct.modo === "editar" && ct.editando && cfPerfil.value !== ct.editando.perfil) t += " Mudar o perfil faz a pessoa sair de todos os aparelhos.";
    setText(cfPerfilHint, t);
  }
  cfPerfil.addEventListener("change", cfPerfilDescrever);

  /** Preenche o diálogo com o modo atual (nova = vazio; editar = a conta em ct.editando). */
  function cfPreencher() {
    const nova = ct.modo === "nova";
    const c = ct.editando;
    showCfError("");
    setText(cfTitle, nova ? "Nova conta" : "Editar conta");
    setText(cfLead, nova
      ? "A pessoa entra com este usuário e senha em qualquer aparelho, inclusive no computador da loja."
      : c.ativa ? "As mudanças valem já na próxima vez que a pessoa usar o painel."
        : "Esta conta está desativada: a pessoa não consegue entrar até alguém reativá-la.");
    cfNome.value = nova ? "" : c.nome;
    cfFuncao.value = nova ? "" : c.funcao;
    cfUsuario.value = "";
    cfUsuarioField.hidden = !nova;
    cfUsuarioFixo.hidden = nova;
    setText(cfUsuarioFixoV, nova ? "" : c.usuario);
    cfSenhaCampos.hidden = !nova;
    cfSenhaHint.hidden = !nova;
    limparCfSenhas();
    cfExtra.hidden = nova;
    if (!nova) {
      btnContaDesativar.hidden = !c.ativa;
      btnContaReativar.hidden = c.ativa;
    }
    setText(btnContaSaveLabel, nova ? "Criar conta" : "Salvar");
    cfMontarPerfis(nova ? "funcionario" : c.perfil);
  }

  function openContaDialog(modo, conta) {
    if (!contasVisiveis() || authLocked || contaDialog.open || ct.busy || shuttingDown) return;
    if (modo === "nova" && !perfisPermitidos().length) return;
    if (modo === "editar" && (!conta || !conta.podeEditar || ehPropria(conta))) return;
    ct.modo = modo;
    ct.editando = modo === "editar" ? Object.assign({}, conta) : null;
    cfPreencher();
    contaDialog.showModal();
    cfNome.focus();
  }

  function closeContaDialog() {
    if (ct.busy) return;
    limparCfSenhas();
    closeDialogAnimated(contaDialog);
  }

  /** Fecha os três diálogos de conta, de cima para baixo (sem animação). */
  function fecharDialogosConta() {
    for (const d of [cdesatDialog, csenhaDialog, contaDialog]) if (d.open) d.close();
  }

  btnContaCancel.addEventListener("click", closeContaDialog);
  contaDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeContaDialog(); });
  onBackdropClick(contaDialog, closeContaDialog);
  contaDialog.addEventListener("close", () => {
    limparCfSenhas(); // a senha nunca fica num diálogo fechado
    if (!csenhaDialog.open && !cdesatDialog.open) ct.editando = null;
  });

  /** Põe a conta devolvida pelo servidor na lista (substitui pelo id ou acrescenta). */
  function contaAplicar(conta) {
    const i = ct.lista.findIndex((c) => c.id === conta.id);
    if (i >= 0) ct.lista[i] = conta;
    else ct.lista.push(conta);
    contasRender();
    histPreencherPessoas();
  }

  /**
   * 409 "versao_mudou": relê a lista e, se a conta ainda pode ser editada, mostra os valores novos no diálogo de
   * edição (o que foi digitado é descartado: "confira e tente de novo"). `mostrar` exibe o aviso no diálogo certo.
   */
  async function contaVersaoMudou(mostrar) {
    const id = ct.editando && ct.editando.id;
    const seq = ct.seq;
    await contasCarregar({ forcar: true }); // a leitura em curso pode ser de antes da gravação que deu o 409
    if (seq !== ct.seq) return;
    const atual = id ? ct.lista.find((c) => c.id === id) : null;
    if (!atual || !atual.podeEditar || ehPropria(atual)) {
      fecharDialogosConta();
      contaAvisar(CONTA_VERSAO_MUDOU_MSG, true);
      return;
    }
    ct.editando = Object.assign({}, atual);
    if (contaDialog.open) cfPreencher();
    mostrar(CONTA_VERSAO_MUDOU_MSG);
  }

  /**
   * Trata os erros comuns de POST /api/contas/<id> (editar, senha, desativar, reativar). Devolve algo verdadeiro se
   * tratou (versão, conta sumida, porta fechada); senão quem chamou mostra contaErroTexto(). No "versao_mudou"
   * devolve a Promise da releitura: quem chamou a espera com o botão ainda ocupado (ct.busy).
   */
  function contaErroComum(status, data, mostrar) {
    if (status === 401 && authLocked) return true; // request() já fechou a porta
    if (data.codigo === "versao_mudou") return contaVersaoMudou(mostrar);
    if (data.codigo === "nao_encontrada" || status === 404) {
      fecharDialogosConta();
      contaAvisar(msgDoServidor(data) || "Conta não encontrada.", true);
      contasCarregar();
      return true;
    }
    if (data.codigo === "sem_permissao" || data.codigo === "propria_conta" || data.codigo === "ultimo_adm") contasCarregar();
    return false;
  }

  function contaErroTexto(status, data) {
    const erro = msgDoServidor(data);
    if (status === 429) return erro || "Muitos pedidos seguidos. Aguarde um minuto.";
    if (data.codigo === "sem_permissao") return erro || "Seu perfil não pode alterar essa conta.";
    return erro || "Não foi possível salvar. Tente de novo.";
  }

  function contaBotaoOcupado(btn, on) {
    btn.classList.toggle("is-loading", on);
    if (on) btn.setAttribute("aria-disabled", "true");
    else btn.removeAttribute("aria-disabled");
  }

  contaForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (ct.busy || !auth.conta || !ct.modo) return;
    const nova = ct.modo === "nova";
    const nome = cleanMsgText(cfNome.value, false);
    const funcao = cleanMsgText(cfFuncao.value, false);
    const perfil = cfPerfil.value;
    if (!nome || tamanho(nome) > NOME_MAX) return showCfError(contaMotivo("nome"), cfNome);
    if (!funcao || tamanho(funcao) > FUNCAO_MAX) return showCfError(contaMotivo("funcao"), cfFuncao);
    const base = ct.editando;
    if (!perfisPermitidos().includes(perfil) && !(base && perfil === base.perfil)) return showCfError(contaMotivo("perfil"), cfPerfil);
    let url;
    let body;
    if (nova) {
      const usuario = cfUsuario.value.trim().toLowerCase();
      const senha = cfSenha.value;
      cfUsuario.value = usuario;
      if (!USUARIO_RE.test(usuario)) return showCfError(contaMotivo("usuario"), cfUsuario);
      if (ct.lista.some((c) => c.usuario === usuario)) return showCfError(contaMotivo("usuario", "usuario_repetido"), cfUsuario);
      if (tamanho(senha) < SENHA_MIN || tamanho(senha) > SENHA_MAX) return showCfError(contaMotivo("senha", "tamanho"), cfSenha);
      if (senha.trim().toLowerCase() === usuario) return showCfError(contaMotivo("senha", "igual_usuario"), cfSenha);
      if (senha !== cfSenha2.value) return showCfError("As duas senhas não são iguais.", cfSenha2);
      url = "/api/contas";
      body = { usuario, nome, funcao, perfil, senha };
    } else {
      if (!base) return;
      body = { versao: base.versao };
      if (nome !== base.nome) body.nome = nome;
      if (funcao !== base.funcao) body.funcao = funcao;
      if (perfil !== base.perfil) body.perfil = perfil;
      if (Object.keys(body).length === 1) { closeContaDialog(); return; } // nada mudou: não grava
      url = contaUrl(base.id);
    }
    showCfError("");
    const seq = ct.seq;
    ct.busy = true;
    contaBotaoOcupado(btnContaSave, true);
    try {
      const { ok, status, data } = await postJSON(url, body, { timeout: 20000 });
      if (seq !== ct.seq) return;
      if (ok && data.ok) {
        const conta = contaLimpa(data.conta);
        ct.busy = false;
        if (conta) contaAplicar(conta);
        limparCfSenhas();
        if (nova) { cfNome.value = ""; cfFuncao.value = ""; cfUsuario.value = ""; }
        closeDialogAnimated(contaDialog);
        const quem = contaRotulo(conta || { nome });
        contaAvisar(nova
          ? "Conta de " + quem + " criada. Já dá para entrar com o usuário " + (conta ? conta.usuario : body.usuario) + "."
          : "Conta de " + quem + " salva." + (body.perfil ? " A pessoa sai dos aparelhos e entra de novo com o perfil novo." : ""));
        contasCarregar();
        return;
      }
      if (status === 401 && authLocked) return;
      const codigo = typeof data.codigo === "string" ? data.codigo : "";
      const campo = typeof data.campo === "string" ? data.campo : "";
      const tratado = nova ? false : contaErroComum(status, data, (m) => showCfError(m));
      if (tratado) { await tratado; return; }
      if (nova && codigo === "sem_permissao") contasCarregar();
      if (codigo === "limite_contas") {
        showCfError(msgDoServidor(data) || "Limite de " + CONTAS_MAX + " contas atingido.");
      } else if ((status === 400 || codigo === "usuario_repetido") && Object.prototype.hasOwnProperty.call(CF_CAMPOS, campo)) {
        if (campo === "senha") limparCfSenhas();
        showCfError(contaMotivo(campo, codigo, data) || msgDoServidor(data), CF_CAMPOS[campo]);
      } else {
        showCfError(contaErroTexto(status, data));
      }
    } catch (err) {
      if (seq === ct.seq && err.name !== "AuthLockedError") showCfError(CONTAS_SEM_REDE_MSG);
    } finally {
      if (seq === ct.seq) {
        ct.busy = false;
        contaBotaoOcupado(btnContaSave, false);
      }
    }
  });

  // ---- "Definir senha nova" de outra conta ----
  function showCsenhaError(text, campo) {
    csenhaError.hidden = !text;
    setText(csenhaError, text || "");
    for (const el of [csenhaNova, csenhaNova2]) el.removeAttribute("aria-invalid");
    if (campo) { campo.setAttribute("aria-invalid", "true"); campo.focus(); }
  }

  function limparCsenha() {
    csenhaNova.value = "";
    csenhaNova2.value = "";
  }

  btnContaDefinirSenha.addEventListener("click", () => {
    const c = ct.editando;
    if (!c || csenhaDialog.open || ct.busy || authLocked) return;
    limparCsenha();
    showCsenhaError("");
    setText(csenhaText, "Para " + contaRotulo(c) + " (" + c.usuario + "). A pessoa sai de todos os aparelhos e passa a entrar com a senha nova. Combine a senha pessoalmente.");
    csenhaDialog.showModal();
    csenhaNova.focus();
  });

  function closeCsenha() {
    if (ct.busy) return;
    limparCsenha();
    closeDialogAnimated(csenhaDialog);
  }
  btnCsenhaCancel.addEventListener("click", closeCsenha);
  csenhaDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeCsenha(); });
  onBackdropClick(csenhaDialog, closeCsenha);
  csenhaDialog.addEventListener("close", limparCsenha); // nunca guarda a senha

  csenhaForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const c = ct.editando;
    if (ct.busy || !c) return;
    const senha = csenhaNova.value;
    if (tamanho(senha) < SENHA_MIN || tamanho(senha) > SENHA_MAX) return showCsenhaError(contaMotivo("senha", "tamanho"), csenhaNova);
    if (senha.trim().toLowerCase() === c.usuario) return showCsenhaError(contaMotivo("senha", "igual_usuario"), csenhaNova);
    if (senha !== csenhaNova2.value) return showCsenhaError("As duas senhas não são iguais.", csenhaNova2);
    showCsenhaError("");
    const seq = ct.seq;
    ct.busy = true;
    contaBotaoOcupado(btnCsenhaSave, true);
    try {
      const { ok, status, data } = await postJSON(contaUrl(c.id), { versao: c.versao, senha }, { timeout: 20000 });
      if (seq !== ct.seq) return;
      if (ok && data.ok) {
        const conta = contaLimpa(data.conta);
        ct.busy = false;
        limparCsenha();
        if (conta) contaAplicar(conta);
        fecharDialogosConta();
        contaAvisar("Senha nova definida para " + contaRotulo(conta || c) + ". A pessoa saiu de todos os aparelhos e entra com a senha nova.");
        return;
      }
      limparCsenha();
      const tratado = contaErroComum(status, data, (m) => showCsenhaError(m, csenhaNova));
      if (tratado) { await tratado; return; }
      if (status === 400 && data.campo === "senha") showCsenhaError(contaMotivo("senha", data.codigo, data), csenhaNova);
      else showCsenhaError(contaErroTexto(status, data));
    } catch (err) {
      limparCsenha();
      if (seq === ct.seq && err.name !== "AuthLockedError") showCsenhaError(CONTAS_SEM_REDE_MSG);
    } finally {
      if (seq === ct.seq) {
        ct.busy = false;
        contaBotaoOcupado(btnCsenhaSave, false);
      }
    }
  });

  // ---- Desativar (com confirmação) e reativar ----
  function showCdesatError(text) {
    cdesatError.hidden = !text;
    setText(cdesatError, text || "");
  }

  btnContaDesativar.addEventListener("click", () => {
    const c = ct.editando;
    if (!c || !c.ativa || cdesatDialog.open || ct.busy || authLocked) return;
    showCdesatError("");
    setText(cdesatTitle, "Desativar a conta de " + contaRotulo(c) + "?");
    cdesatDialog.showModal();
    btnCdesatCancel.focus(); // o foco começa no caminho seguro
  });

  function closeCdesat() {
    if (ct.busy) return;
    closeDialogAnimated(cdesatDialog);
  }
  btnCdesatCancel.addEventListener("click", closeCdesat);
  cdesatDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeCdesat(); });
  onBackdropClick(cdesatDialog, closeCdesat);

  /** POST {versao, ativa}. `mostrar` = onde aparece o erro (confirmação ou diálogo de edição). */
  async function contaMudarAtiva(ativa, btn, mostrar) {
    const c = ct.editando;
    if (ct.busy || !c) return;
    const seq = ct.seq;
    ct.busy = true;
    contaBotaoOcupado(btn, true);
    try {
      const { ok, status, data } = await postJSON(contaUrl(c.id), { versao: c.versao, ativa }, { timeout: 15000 });
      if (seq !== ct.seq) return;
      if (ok && data.ok) {
        const conta = contaLimpa(data.conta);
        ct.busy = false;
        if (conta) contaAplicar(conta);
        fecharDialogosConta();
        contaAvisar(ativa
          ? "Conta de " + contaRotulo(conta || c) + " reativada. Já dá para entrar de novo."
          : "Conta de " + contaRotulo(conta || c) + " desativada. A pessoa saiu de todos os aparelhos.");
        return;
      }
      if (data.codigo === "versao_mudou" && cdesatDialog.open) {
        // volta para o diálogo de edição com os valores novos (lá aparece o aviso)
        cdesatDialog.close();
        await contaErroComum(status, data, (m) => showCfError(m));
        return;
      }
      const tratado = contaErroComum(status, data, mostrar);
      if (tratado) { await tratado; return; }
      mostrar(contaErroTexto(status, data));
    } catch (err) {
      if (seq === ct.seq && err.name !== "AuthLockedError") mostrar(CONTAS_SEM_REDE_MSG);
    } finally {
      if (seq === ct.seq) {
        ct.busy = false;
        contaBotaoOcupado(btn, false);
      }
    }
  }

  btnCdesatConfirm.addEventListener("click", () => {
    if (btnCdesatConfirm.getAttribute("aria-disabled") === "true") return;
    contaMudarAtiva(false, btnCdesatConfirm, showCdesatError);
  });
  btnContaReativar.addEventListener("click", () => {
    if (btnContaReativar.getAttribute("aria-disabled") === "true") return;
    contaMudarAtiva(true, btnContaReativar, (m) => showCfError(m));
  });

  /** Esquece a lista de contas e fecha os diálogos (outra pessoa, porta fechada, perfil sem "contas"). */
  function contasEsquecer() {
    ct.seq++;
    ct.lista = [];
    ct.carregada = false;
    ct.carregando = null;
    ct.erro = "";
    ct.modo = "";
    ct.editando = null;
    ct.busy = false;
    fecharDialogosConta();
    limparCfSenhas();
    limparCsenha();
    cfNome.value = "";
    cfFuncao.value = "";
    cfUsuario.value = "";
    contasBusca.value = "";
    contasLoading.hidden = true;
    for (const b of [btnContasAtualizar, btnContaSave, btnCsenhaSave, btnCdesatConfirm, btnContaReativar]) contaBotaoOcupado(b, false);
    contaAvisar("");
    contasRender();
  }

  // ======================================================================
  // Histórico de anúncios: GET /api/historico ?de=&ate=&conta=&q=&antes= -> {ok, itens:[…], mais}
  // ======================================================================
  // Cada item: {t (ISO com fuso), conta_id, usuario, nome, funcao, texto, resultado, origem, tipo}. O texto do anúncio
  // é dado do usuário: só por textContent (com white-space: pre-wrap para as quebras de linha). Sem sondagem.
  const HIST_BUSCA_MAX = 100; // = server.HISTORICO_BUSCA_MAX
  const HIST_RETENCAO_DIAS = 90; // = server.HISTORICO_RETENCAO_DIAS
  const HIST_SEM_CONTA = "antes das contas"; // = server.HISTORICO_SEM_CONTA
  const HIST_DATA_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  const HIST_T_RE = /^([0-9]{4}-[0-9]{2}-[0-9]{2})[T ]([0-9]{2}:[0-9]{2}(?::[0-9]{2})?)(?:\.([0-9]+))?(Z|[+-][0-9]{2}:?[0-9]{2})?$/;
  // = server.HISTORICO_RESULTADOS / _ORIGENS / _TIPOS (o que não estiver aqui não aparece)
  const HIST_RESULTADOS = {
    ok: ["Tocou", "badge--ok"],
    ocupado: ["Não tocou: caixas ocupadas", "badge--warn"],
    erro: ["Não tocou: erro", "badge--bad"],
    sem_internet: ["Não tocou: sem internet", "badge--warn"],
    limite: ["Não tocou: pedidos demais", "badge--warn"],
    interrompido: ["Interrompido", "badge--warn"],
  };
  const HIST_ORIGENS = { local: "PC das caixas", rede: "Pela rede" };
  // v2.8 (P6): "Pelo painel" (antes era Digitado): inclui as mensagens prontas, que ninguém digitou na hora
  const HIST_TIPOS = { digitado: "Pelo painel", tocar_agora: "Tocar agora", agendado: "Agendado", teste_caixas: "Teste das caixas" };
  const temChave = (obj, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(obj, k);
  const histDiaFmt = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const histDiaAnoFmt = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const histHoraFmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const histCompletoFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeStyle: "medium" });

  const hs = { itens: [], mais: false, seq: 0, ctrl: null, ultimoDia: "", carregando: false, erro: false, debounce: 0, chave: "" };

  /** O filtro de pessoa precisa da lista de contas (capacidade "contas") e de poder ver todos. */
  const histPodeFiltrarPessoa = () => auth.modoContas && pode("historico_todos") && pode("contas") && !!auth.conta;
  /** O funcionário vê só os próprios (o servidor força; aqui é só o texto da tela). */
  const histSoProprios = () => auth.modoContas && !pode("historico_todos");

  /** "AAAA-MM-DD" da data local de `d`. */
  const diaIso = (d) => d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());

  /** Date de um "t" do servidor (ISO com fuso e microssegundos), ou null. */
  function histData(t) {
    const m = HIST_T_RE.exec(t);
    if (!m) return null;
    const ms = m[3] ? "." + (m[3] + "00").slice(0, 3) : "";
    let tz = m[4] || "";
    if (tz.length === 5) tz = tz.slice(0, 3) + ":" + tz.slice(3); // +0300 -> +03:00
    const d = new Date(m[1] + "T" + m[2] + ms + tz);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  /** Item como a tela usa: só campos conhecidos, textos cortados. */
  function histItemLimpo(x) {
    if (!x || typeof x !== "object" || typeof x.t !== "string" || x.t.length > 40 || typeof x.texto !== "string") return null;
    const quando = histData(x.t);
    if (!quando) return null;
    return {
      t: x.t,
      quando,
      texto: x.texto.slice(0, MAX_CHARS * 2),
      nome: str(x.nome, 160) || HIST_SEM_CONTA,
      funcao: str(x.funcao, 120),
      usuario: str(x.usuario, 80),
      resultado: temChave(HIST_RESULTADOS, x.resultado) ? x.resultado : "",
      origem: temChave(HIST_ORIGENS, x.origem) ? x.origem : "",
      tipo: temChave(HIST_TIPOS, x.tipo) ? x.tipo : "",
    };
  }

  function showHistError(text) {
    histError.hidden = !text;
    setText(histError, text || "");
    hs.erro = !!text;
  }

  /** Marca o filtro recusado pelo servidor (400 "campo") ou pelo cliente. */
  function histMarcarCampo(campo) {
    const mapa = { q: histQ, de: histDe, ate: histAte, conta: histConta };
    for (const el of Object.values(mapa)) el.removeAttribute("aria-invalid");
    if (temChave(mapa, campo)) mapa[campo].setAttribute("aria-invalid", "true");
  }

  const histFiltrosAtivos = () => !!(histQ.value.trim() || histDe.value || histAte.value || (histPodeFiltrarPessoa() && histConta.value));

  /** Lê e confere os filtros antes de pedir (o servidor confere de novo). */
  function histLerFiltros() {
    const q = histQ.value.trim();
    if (tamanho(q) > HIST_BUSCA_MAX) return { erro: "A busca pode ter até " + HIST_BUSCA_MAX + " caracteres.", campo: "q" };
    const de = histDe.value;
    const ate = histAte.value;
    if (de && !HIST_DATA_RE.test(de)) return { erro: "Data inicial inválida.", campo: "de" };
    if (ate && !HIST_DATA_RE.test(ate)) return { erro: "Data final inválida.", campo: "ate" };
    if (de && ate && de > ate) return { erro: "A data final vem antes da inicial.", campo: "ate" };
    const conta = histPodeFiltrarPessoa() && CONTA_ID_RE.test(histConta.value) ? histConta.value : "";
    return { q, de, ate, conta };
  }

  function histErroTexto(status, data) {
    const erro = msgDoServidor(data);
    if (status === 429) return erro || "Muitos pedidos seguidos. Aguarde um minuto.";
    if (status === 403) return erro || "Sem permissão para ver o histórico.";
    if (status === 404 && !erro) return "Este servidor ainda não tem o histórico de anúncios.";
    return erro || "Não foi possível carregar o histórico. Toque em Atualizar.";
  }

  function histOcupado(append, on) {
    contaBotaoOcupado(append ? btnHistMais : btnHistAtualizar, on);
    histList.setAttribute("aria-busy", on ? "true" : "false");
  }

  /**
   * Lê uma página. `append` = "Carregar mais" (antes = o "t" do último item). A query vai sempre por
   * URLSearchParams: o "t" leva o fuso ("-03:00", "+01:00") e um "+" cru viraria espaço (400 no servidor).
   */
  async function histCarregar(append) {
    if (authLocked || !histDialog.open) return;
    if (append && (hs.carregando || !hs.mais || !hs.itens.length)) return;
    clearTimeout(hs.debounce);
    const f = histLerFiltros();
    histMarcarCampo(f.campo || null);
    if (f.erro) {
      if (hs.ctrl) hs.ctrl.abort();
      hs.seq++;
      hs.carregando = false;
      histOcupado(false, false);
      histOcupado(true, false);
      histEsvaziar(); // como no 400 do servidor: nada de lista (nem "Mostrando N") de outro filtro
      showHistError(f.erro);
      histResumo();
      return;
    }
    // "Carregar mais" só continua a lista dos MESMOS filtros; mudou algo (busca ainda no debounce) = lê do começo
    const chave = histChave(f);
    if (append && chave !== hs.chave) append = false;
    if (hs.ctrl) hs.ctrl.abort();
    const ctrl = new AbortController();
    hs.ctrl = ctrl;
    const seq = ++hs.seq;
    const params = new URLSearchParams();
    if (f.q) params.set("q", f.q);
    if (f.de) params.set("de", f.de);
    if (f.ate) params.set("ate", f.ate);
    if (f.conta) params.set("conta", f.conta);
    if (append) params.set("antes", hs.itens[hs.itens.length - 1].t);
    const qs = params.toString();
    hs.carregando = true;
    histOcupado(!append, false); // um pedido interrompido não deixa o outro botão girando
    histOcupado(!!append, true);
    if (!append) showHistError("");
    histResumo();
    try {
      const { ok, status, data } = await getJSON("/api/historico" + (qs ? "?" + qs : ""), { timeout: 15000, signal: ctrl.signal });
      if (seq !== hs.seq) return;
      if (ok && data.ok && Array.isArray(data.itens)) {
        const novos = data.itens.slice(0, 200).map(histItemLimpo).filter(Boolean);
        if (!append) { hs.itens = []; hs.ultimoDia = ""; }
        hs.chave = chave; // os filtros que produziram a lista na tela
        hs.itens = hs.itens.concat(novos);
        hs.mais = data.mais === true && novos.length > 0;
        showHistError("");
        histRender(novos, !!append);
        return;
      }
      if (status === 401 && authLocked) return;
      const campo = typeof data.campo === "string" ? data.campo : "";
      if (status === 400 && campo === "antes") {
        hs.mais = false; // a página seguinte não vale mais: recomeça pelo "Atualizar"
        showHistError("Não deu para continuar a lista. Toque em Atualizar.");
        return;
      }
      showHistError(histErroTexto(status, data));
      histMarcarCampo(campo);
      if (!append) histEsvaziar(); // nada de lista de outro filtro
    } catch (err) {
      if (seq !== hs.seq || err.name === "AbortError" || err.name === "AuthLockedError") return;
      showHistError(err.name === "TimeoutError" ? "O servidor demorou para responder. Toque em Atualizar." : "Não foi possível falar com o servidor. Toque em Atualizar.");
    } finally {
      if (seq === hs.seq) {
        hs.carregando = false;
        hs.ctrl = null;
        histOcupado(!!append, false);
        histResumo();
      }
    }
  }

  /** Assinatura dos filtros (o "Carregar mais" só vale para a lista que eles produziram). */
  const histChave = (f) => JSON.stringify([f.q, f.de, f.ate, f.conta]);

  /** Tira a lista da tela (filtro recusado pelo cliente ou pelo servidor). */
  function histEsvaziar() {
    hs.itens = [];
    hs.mais = false;
    hs.ultimoDia = "";
    hs.chave = "";
    histList.replaceChildren();
  }

  function histDiaRotulo(d) {
    const hoje = new Date();
    const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
    const k = diaIso(d);
    if (k === diaIso(hoje)) return "Hoje";
    if (k === diaIso(ontem)) return "Ontem";
    return upFirst((d.getFullYear() === hoje.getFullYear() ? histDiaFmt : histDiaAnoFmt).format(d));
  }

  /** Acrescenta (ou troca) as linhas; um cabeçalho por dia. */
  function histRender(novos, append) {
    const frag = document.createDocumentFragment();
    for (const it of novos) {
      const dia = diaIso(it.quando);
      if (dia !== hs.ultimoDia) {
        hs.ultimoDia = dia;
        const li = mk("li", "hist__day");
        li.setAttribute("aria-hidden", "true"); // só visual: cada linha leva a própria data para o leitor de tela
        li.appendChild(mk("h3", "hist__day-t", histDiaRotulo(it.quando)));
        frag.appendChild(li);
      }
      frag.appendChild(histLinha(it));
    }
    if (append) histList.appendChild(frag);
    else histList.replaceChildren(frag);
  }

  /** Uma entrada: hora | quem (nome, função · usuário) | texto (literal) | resultado, tipo · origem. */
  function histLinha(it) {
    const li = mk("li", "hrow");
    const time = mk("time", "hrow__time");
    time.append(mk("span", "sr-only", histDiaRotulo(it.quando) + ", "), histHoraFmt.format(it.quando));
    time.dateTime = it.quando.toISOString();
    time.title = histCompletoFmt.format(it.quando);
    const main = mk("div", "hrow__main");
    const who = mk("p", "hrow__who");
    const semConta = it.nome === HIST_SEM_CONTA && !it.usuario;
    who.appendChild(mk("span", "hrow__nome" + (semConta ? " is-sem-conta" : ""), it.nome));
    const extra = [it.funcao, it.usuario].filter(Boolean).join(" · ");
    if (extra) who.appendChild(mk("span", "hrow__funcao", extra));
    const texto = mk("p", "hrow__texto", it.texto); // textContent: "<script>" aparece como texto
    const meta = mk("p", "hrow__meta");
    const r = HIST_RESULTADOS[it.resultado];
    if (r) meta.appendChild(mk("span", "badge " + r[1], r[0]));
    const det = [HIST_TIPOS[it.tipo], HIST_ORIGENS[it.origem]].filter(Boolean).join(" · ");
    if (det) meta.appendChild(mk("span", "hrow__det", det));
    main.append(who, texto, meta);
    li.append(time, main);
    return li;
  }

  /** Linha de resumo, "Carregar mais", "Limpar filtros" e o vazio. */
  function histResumo() {
    const n = hs.itens.length;
    const filtros = histFiltrosAtivos();
    btnHistLimpar.hidden = !filtros;
    btnHistMais.hidden = !(hs.mais && n);
    if (hs.carregando && !n) setText(histSummary, "Carregando…");
    else if (n) setText(histSummary, "Mostrando " + plural(n, "anúncio", "anúncios") + (hs.mais ? ". Há mais antigos." : "."));
    else setText(histSummary, "");
    const vazio = !n && !hs.carregando && !hs.erro;
    histEmpty.hidden = !vazio;
    if (vazio) {
      setText(histEmpty, filtros ? "Nenhum anúncio com esses filtros."
        : histSoProprios() ? "Você ainda não fez nenhum anúncio nos últimos " + HIST_RETENCAO_DIAS + " dias."
          : "Nenhum anúncio nos últimos " + HIST_RETENCAO_DIAS + " dias.");
    }
  }

  /** Opções do filtro de pessoa (da lista de contas; desativadas também, o histórico guarda o nome delas). */
  function histPreencherPessoas() {
    const mostrar = histPodeFiltrarPessoa();
    histContaField.hidden = !mostrar;
    const atual = histConta.value;
    const frag = document.createDocumentFragment();
    frag.appendChild(new Option("Todas as pessoas", ""));
    const ordenadas = mostrar ? ct.lista.slice().sort((a, b) => contaRotulo(a).localeCompare(contaRotulo(b), "pt-BR", { sensitivity: "base" })) : [];
    for (const c of ordenadas) frag.appendChild(new Option(contaRotulo(c) + (c.ativa ? "" : " (desativada)"), c.id));
    histConta.replaceChildren(frag);
    histConta.value = ordenadas.some((c) => c.id === atual) ? atual : "";
  }

  /** Texto e filtros conforme o perfil. */
  function histAplicarPerfil() {
    setText(histLead, histSoProprios()
      ? "Os seus anúncios dos últimos " + HIST_RETENCAO_DIAS + " dias, do mais novo para o mais antigo. Ninguém apaga nem edita."
      : "Os anúncios dos últimos " + HIST_RETENCAO_DIAS + " dias, do mais novo para o mais antigo, com quem fez cada um. Ninguém apaga nem edita.");
    histPreencherPessoas();
    const hoje = new Date();
    const minimo = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - HIST_RETENCAO_DIAS);
    for (const el of [histDe, histAte]) {
      el.max = diaIso(hoje);
      el.min = diaIso(minimo);
    }
  }

  function openHistorico() {
    if (authLocked || histDialog.open || shuttingDown) return;
    histAplicarPerfil();
    showHistError("");
    histMarcarCampo(null);
    histDialog.showModal();
    btnHistClose.focus();
    if (histPodeFiltrarPessoa() && !ct.carregada) contasCarregar(); // preenche o filtro de pessoa quando chegar
    histCarregar(false);
  }

  function closeHistorico() {
    clearTimeout(hs.debounce);
    closeDialogAnimated(histDialog);
  }

  btnHistAbrir.addEventListener("click", openHistorico);
  btnHistClose.addEventListener("click", closeHistorico);
  histDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeHistorico(); });
  onBackdropClick(histDialog, closeHistorico);
  histDialog.addEventListener("close", () => {
    clearTimeout(hs.debounce);
    if (hs.ctrl) hs.ctrl.abort();
  });
  histFilters.addEventListener("submit", (e) => { e.preventDefault(); histCarregar(false); });
  // Enter na busca: o formulário não tem botão de enviar e os campos de data impedem o envio implícito
  histQ.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    e.preventDefault();
    histCarregar(false);
  });
  histQ.addEventListener("input", () => {
    clearTimeout(hs.debounce);
    hs.debounce = setTimeout(() => histCarregar(false), 450); // menos pedidos enquanto digita (60/min no servidor)
  });
  for (const el of [histConta, histDe, histAte]) el.addEventListener("change", () => histCarregar(false));
  btnHistLimpar.addEventListener("click", () => {
    histQ.value = "";
    histDe.value = "";
    histAte.value = "";
    histConta.value = "";
    histCarregar(false);
    histQ.focus();
  });
  btnHistAtualizar.addEventListener("click", () => {
    if (btnHistAtualizar.getAttribute("aria-disabled") === "true") return;
    histCarregar(false);
  });
  btnHistMais.addEventListener("click", () => {
    if (btnHistMais.getAttribute("aria-disabled") === "true") return;
    histCarregar(true);
  });

  /** Esquece o histórico mostrado e os filtros (a próxima pessoa nunca vê o da anterior). */
  function histLimpar() {
    clearTimeout(hs.debounce);
    if (hs.ctrl) hs.ctrl.abort();
    hs.seq++;
    hs.ctrl = null;
    hs.itens = [];
    hs.mais = false;
    hs.ultimoDia = "";
    hs.chave = "";
    hs.carregando = false;
    if (histDialog.open) histDialog.close();
    histList.replaceChildren();
    histQ.value = "";
    histDe.value = "";
    histAte.value = "";
    histConta.replaceChildren(new Option("Todas as pessoas", ""));
    histMarcarCampo(null);
    showHistError("");
    histOcupado(false, false);
    histOcupado(true, false);
    histResumo();
  }

  /** Outra pessoa / porta fechada: some a lista de contas e o histórico da anterior. */
  function contasHistLimpar() {
    contasEsquecer();
    histLimpar();
  }

  /** Chamado por aplicarPermissoes(): mostra/esconde as áreas e esquece o que o perfil não pode mais ver. */
  function contasAplicarPermissoes() {
    contasSection.hidden = !auth.modoContas;
    if (!contasVisiveis() && (ct.lista.length || ct.carregando || contaDialog.open || csenhaDialog.open || cdesatDialog.open)) contasEsquecer();
    else contasRender();
    histPreencherPessoas();
    if (histDialog.open) histAplicarPerfil();
  }

  // ======================================================================
  // 17c. Som da loja (tile, avisos e assistente "Minhas saídas de som")
  // ======================================================================
  // Contrato v2.3 (F1). O navegador só LÊ o estado e pede ações ao servidor;
  // quem decide (e recusa) é sempre o servidor. A interface apenas esconde o
  // que o aparelho remoto não pode fazer (o servidor devolve 403 de qualquer jeito).
  // Todo texto que vem da API (apelido, nome do sistema, alertas) entra no DOM
  // só por textContent — nomes de terceiros nunca passam por innerHTML.
  const SOM_HEARD_TTL_MS = 5 * 60 * 1000; // igual ao servidor: teste vale por 5 min
  const SOM_VISTO_KEY = "proclamare_som_visto"; // alertas "visto" neste aparelho
  const SOM_AVISOS_FIXOS = ["padrao_windows_mudou", "saida_alterada_remoto", "usb_mudou_retestar", "saida_mudou", "nenhuma_saida_conectada"];
  // v2.8.12: o único aviso de som que o gerente (capacidade "musica", sem "som") também vê: é ele quem tenta tocar música
  const SOM_AVISO_GERENTE = "nenhuma_saida_conectada";
  const SOM_GRUPOS = [
    ["pc", "Neste PC"],
    ["bluetooth", "Bluetooth"],
    ["musica_spotify", "Música do Spotify"],
    ["rede", "Na rede"],
  ];
  const SOM_NOME_SUGERIDO = {
    linha: "Cabo para a mesa",
    placa_interna: "Alto-falantes do PC",
    usb: "Placa USB",
    usb_multicanal: "Interface USB",
    hdmi: "Monitor (HDMI)",
    fone: "Fone de ouvido",
    bt_a2dp: "Caixa Bluetooth",
  };
  const SOM_ICONE = { linha: "plug", placa_interna: "speaker", usb: "plug", usb_multicanal: "plug", hdmi: "monitor", fone: "headphones", bt_a2dp: "bluetooth" };
  const SOM_PREFS_PADRAO = {
    se_indisponivel: "outra_aprovada_ou_falhar",
    abaixar: { spotify_api: true, youtube: true },
    teste: { abaixar_musica_remoto: true, abaixar_musica_local: false },
    monitor: { ativo: true, alerta_silencio_min: 10, horario: { inicio: "07:00", fim: "22:00" } },
  };
  const SOM_MSG = {
    teste_necessario: "Teste esta saída e confirme que ouviu antes de usá-la.",
    em_uso_exclusivo: "Outro programa está usando esta saída em modo exclusivo (por exemplo, o Spotify). Desligue o modo exclusivo dele e tente de novo.",
    motor_contaminado: "O Proclamare precisa ser reiniciado para voltar a tocar.",
    ausente: "Não consegui abrir esta saída. Confira o cabo ou a caixa e tente de novo.",
    indisponivel: "As saídas de som não estão disponíveis neste computador.",
    varredura_em_andamento: "Já existe uma busca em andamento.",
    saida_em_uso: "Esta é a saída dos anúncios. Escolha outra antes de desaprovar.",
    nao_suportada: "O Proclamare não consegue tocar nesta saída.",
    nada_a_adotar: "Não há uma saída aprovada ausente para substituir.",
  };
  const NET_FAIL_MSG = "Não foi possível falar com o servidor. Tente de novo.";

  // ---- elementos ----
  const somTile = $("som-tile");
  const somTileLabel = $("som-tile-label");
  const somStatusRow = somTile.closest(".status-row");
  const somNotices = $("som-notices");
  const somSection = $("som-section");
  const somTitle = $("som-title");
  const somOff = $("som-off");
  const somSteps = $("som-steps");
  const btnSomScan = $("btn-som-scan");
  const btnSomScanLabel = $("btn-som-scan-label");
  const somScanStatus = $("som-scan-status");
  const somEmpty = $("som-empty");
  const somListError = $("som-list-error");
  const somListOk = $("som-list-ok");
  const somList = $("som-list");
  const somTestEl = $("som-test");
  const somTestTitle = $("som-test-title");
  const somTestName = $("som-test-name");
  const somTestNeed = $("som-test-need");
  const somTestWarn = $("som-test-warn");
  const somTestDuck = $("som-test-duck");
  const btnSomPlay = $("btn-som-play");
  const btnSomPlayLabel = $("btn-som-play-label");
  const btnSomTestClose = $("btn-som-test-close");
  const somTestStatus = $("som-test-status");
  const somTestError = $("som-test-error");
  const somHeard = $("som-heard");
  const btnSomYes = $("btn-som-yes");
  const btnSomNo = $("btn-som-no");
  const btnSomAgain = $("btn-som-again");
  const somNo = $("som-no");
  const somSignal = $("som-signal");
  const btnSomNext = $("btn-som-next");
  const somSave = $("som-save");
  const somNickname = $("som-nickname");
  const btnSomUse = $("btn-som-use");
  const btnSomName = $("btn-som-name");
  const somExtra = $("som-extra");
  const btnSomUseUntested = $("btn-som-use-untested");
  const btnSomForget = $("btn-som-forget");
  const somPrefsEl = $("som-prefs");
  const prefNote = $("pref-note");
  const prefStatus = $("pref-status");
  const prefError = $("pref-error");
  const prefFallbackWindows = $("pref-fallback-windows");
  const prefFallbackWindowsHint = $("pref-fallback-windows-hint");
  const prefSilencio = $("pref-silencio");
  const prefHorIni = $("pref-hor-ini");
  const prefHorFim = $("pref-hor-fim");

  // ---- estado ----
  const somState = { estado: null, saidas: [], varredura: null, scanned: false, scanBusy: false, falhas: 0 };
  const somOuviu = new Map(); // sid -> instante (ms) em que ESTE aparelho confirmou "ouviu"
  const somToastVistos = new Set(); // "codigo|desde": cada alerta vira toast uma vez só
  const somTeste = { sid: null, intent: "testar", busy: false, sinal: null, tentadas: new Set(), opener: null, cooldown: 0, esquecer: 0 };
  let somAberto = false; // diálogo de Configurações aberto: liga o poll de 1 s
  let somEstadoSig = "";
  let somListaSig = "";
  let somListaPendente = false;
  let somAvisosSig = "";
  let somComoCorrigir = false;
  let somPrefs = null; // últimas preferências CONHECIDAS (null = o servidor ainda não disse)
  let somPrefsFila = Promise.resolve();
  let somPrefTimer = 0;
  let somOcupado = false; // uma ação de /saida em andamento
  let somErroDoPoll = false;
  let somOkTimer = 0;

  function somEl(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  /** Mensagem humana para uma resposta de erro de /api/som/*. */
  function somErro(r, fallback) {
    const d = (r && r.data) || {};
    if (SOM_MSG[d.codigo]) return SOM_MSG[d.codigo];
    switch (r && r.status) {
      case 403: return "Isto só pode ser feito no computador da loja (PC do Proclamare).";
      case 404: return "Esta saída não existe mais. Toque em “Procurar de novo”.";
      case 409: return "Já existe um anúncio ou teste tocando. Aguarde terminar.";
      case 412: return SOM_MSG.teste_necessario;
      case 429: return "Muitas tentativas seguidas. Aguarde alguns segundos.";
      default: break;
    }
    if (typeof d.error === "string" && d.error) return d.error;
    return fallback;
  }

  const somFind = (sid) => somState.saidas.find((s) => s.sid === sid) || null;
  const somAtual = () => (somState.estado && somState.estado.saida_anuncio ? somState.estado.saida_anuncio : null);
  const somEhAtual = (sid) => { const a = somAtual(); return !!a && a.sid === sid; };
  const somAlerta = (codigo) => !!(somState.estado && Array.isArray(somState.estado.alertas) && somState.estado.alertas.some((a) => a.codigo === codigo));
  const somOuviuRecente = (sid) => { const t = somOuviu.get(sid); return t !== undefined && Date.now() - t < SOM_HEARD_TTL_MS; };
  const somHorarioComercial = () => { const h = new Date().getHours(); return h >= 7 && h < 22; };

  /** Nome mostrado em negrito: apelido, ou o nome sugerido para o tipo da saída. */
  function somNome(s) {
    if (s.apelido) return s.apelido;
    if (s.tipo === "spotify_connect") return s.nome_sistema || "Aparelho Spotify";
    const base = SOM_NOME_SUGERIDO[s.subtipo];
    if (!base) return s.nome_sistema || "Saída de som";
    if (s.subtipo === "usb") {
      const irmas = somState.saidas.filter((x) => x.subtipo === "usb");
      return base + " " + (irmas.findIndex((x) => x.sid === s.sid) + 1);
    }
    return base;
  }

  const somOk = (s) => s.estado === "disponivel" || s.estado === "mutada" || s.estado === "volume_zero" || s.estado === "em_uso_exclusivo";
  const somPodeAnunciar = (s) => !!(s.capacidades && s.capacidades.anuncio);
  const somSoNoPc = (s) => isRemote() && s.exige_local === true;
  /** Há uma saída dos anúncios sumida/suspensa e esta é uma candidata a assumir o lugar dela. */
  function somSubstitui(s) {
    const a = somAtual();
    return !!a && (a.estado === "ausente" || a.estado === "suspensa") && !s.aprovada && s.sid !== a.sid
      && (s.tipo === "local" || s.tipo === "bluetooth") && s.estado === "disponivel";
  }
  const somPrecisaTeste = (s) => !somOuviuRecente(s.sid) && (isRemote() || !s.confirmada_em);

  // ---------------------------------------------------------------------
  // Tile "Som da loja" e avisos
  // ---------------------------------------------------------------------
  /** Texto e tom do tile a partir de /estado (null = esconder o tile). */
  function somTileView(d) {
    if (!d || d.disponivel !== true) return null;
    if (d.motor_ok === false) return { text: "Reinicie o Proclamare", tone: "bad" };
    const a = d.saida_anuncio;
    if (!a) return { text: "Padrão do Windows · Configurar", tone: "warn" };
    const nome = a.apelido || "Saída dos anúncios";
    switch (a.estado) {
      case "ok":
        return somAlerta("silencio") ? { text: nome + " · em silêncio", tone: "" } : { text: nome + " · pronta", tone: "ok" };
      case "mutada": return { text: "Saída mutada no Windows", tone: "bad" };
      case "volume_zero": return { text: "Volume em 0% no Windows", tone: "bad" };
      case "em_uso_exclusivo": return { text: "Em uso exclusivo por outro app", tone: "bad" };
      case "suspensa": return { text: "Saída suspensa · teste de novo", tone: "warn" };
      default:
        if (a.tipo === "bluetooth") return { text: "Bluetooth desconectado", tone: "bad" };
        return { text: a.tipo === "local" ? "Cabo desconectado" : "Saída desconectada", tone: "bad" };
    }
  }

  function somAplicarTile(view) {
    somTile.hidden = !view;
    somStatusRow.classList.toggle("has-som", !!view);
    if (!view) return;
    setText(somTileLabel, view.text);
    somTile.classList.toggle("is-ok", view.tone === "ok");
    somTile.classList.toggle("is-warn", view.tone === "warn");
    somTile.classList.toggle("is-bad", view.tone === "bad");
    const title = view.text + " — abrir as saídas de som";
    if (somTile.title !== title) somTile.title = title;
  }

  function somLerVistos() {
    try { const v = JSON.parse(store.get(SOM_VISTO_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; }
  }

  /** Um botão de texto para os avisos (alvo de toque de 44 px). */
  function somBotaoTexto(label, act) {
    const b = somEl("button", "btn btn--text", label);
    b.type = "button";
    b.dataset.act = act;
    return b;
  }

  function somAplicarAvisos(d) {
    const vistos = somLerVistos();
    const lista = d && d.disponivel === true && Array.isArray(d.alertas) ? d.alertas : [];
    const completo = pode("som");
    const fixos = lista.filter((a) => a && SOM_AVISOS_FIXOS.includes(a.codigo) && (completo || a.codigo === SOM_AVISO_GERENTE) && !(a.codigo === "saida_alterada_remoto" && vistos[a.codigo] === a.desde));
    const sig = JSON.stringify([fixos.map((a) => [a.codigo, a.desde, a.mensagem]), somComoCorrigir, completo]);
    if (sig === somAvisosSig) return;
    somAvisosSig = sig;
    somNotices.hidden = fixos.length === 0;
    const frag = document.createDocumentFragment();
    for (const a of fixos) {
      const bad = a.codigo === "saida_alterada_remoto" || a.codigo === SOM_AVISO_GERENTE;
      const card = somEl("div", "som-notice" + (bad ? " som-notice--bad" : ""));
      const icon = makeIcon("alert");
      icon.classList.add("som-notice__icon");
      const body = somEl("div", "som-notice__body");
      body.appendChild(somEl("p", "som-notice__text", String(a.mensagem || ""))); // a mensagem do servidor já diz onde os anúncios continuam
      if (a.codigo === "padrao_windows_mudou" && somComoCorrigir) {
        body.appendChild(somEl("p", "som-notice__more",
          "No Windows: Configurações → Sistema → Som → Saída, e escolha o aparelho que toca a música da loja. O Proclamare não troca o padrão do Windows por você."));
      }
      if (a.codigo === SOM_AVISO_GERENTE && somComoCorrigir) {
        body.appendChild(somEl("p", "som-notice__more",
          "Ligue o cabo do amplificador no conector VERDE (saída, desenho de fone) atrás do computador — o azul e o rosa são entradas. Se a caixa é USB, HDMI ou Bluetooth, confira se está ligada. Depois, no Windows, em Configurações → Sistema → Som, escolha a caixa como saída."));
      }
      const acoes = somEl("div", "som-notice__actions");
      if (a.codigo === "padrao_windows_mudou" || a.codigo === SOM_AVISO_GERENTE) {
        const b = somBotaoTexto(somComoCorrigir ? "Ocultar" : "Como corrigir", "como-corrigir");
        b.setAttribute("aria-expanded", String(somComoCorrigir));
        acoes.appendChild(b);
      }
      if (a.codigo === "saida_alterada_remoto") {
        const b = somBotaoTexto("Marcar como visto", "visto");
        b.dataset.codigo = a.codigo;
        b.dataset.desde = String(a.desde || "");
        acoes.appendChild(b);
      }
      if (completo) acoes.appendChild(somBotaoTexto("Ver saídas de som", "abrir"));
      body.appendChild(acoes);
      card.append(icon, body);
      frag.appendChild(card);
    }
    somNotices.replaceChildren(frag);
  }

  somNotices.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    if (b.dataset.act === "abrir") { openSettings("som"); return; }
    if (b.dataset.act === "como-corrigir") { somComoCorrigir = !somComoCorrigir; somAvisosSig = ""; somAplicarAvisos(somState.estado); return; }
    if (b.dataset.act === "visto") {
      // Só este aparelho esconde o aviso; ele some de vez quando o destino é escolhido no PC da loja.
      const vistos = somLerVistos();
      vistos[b.dataset.codigo] = b.dataset.desde;
      store.set(SOM_VISTO_KEY, JSON.stringify(vistos));
      somAvisosSig = "";
      somAplicarAvisos(somState.estado);
    }
  });
  somTile.addEventListener("click", () => openSettings("som"));

  /** Cada alerta novo vira um toast discreto, uma vez (os fixos já têm cartão próprio). */
  function somToasts(d) {
    // v2.8.12: o gerente também lê /api/som/estado, mas os toasts de som continuam só do ADM (ele vê só o cartão SOM_AVISO_GERENTE)
    if (!pode("som") || !d || d.disponivel !== true || !Array.isArray(d.alertas)) return;
    for (const a of d.alertas) {
      if (!a || SOM_AVISOS_FIXOS.includes(a.codigo) || typeof a.mensagem !== "string" || !a.mensagem) continue;
      const chave = a.codigo + "|" + a.desde;
      if (somToastVistos.has(chave)) continue;
      somToastVistos.add(chave);
      toast(a.mensagem, a.codigo === "motor_contaminado" ? "error" : "warn", { duration: 9000 });
    }
  }

  function somLerPrefs(p) {
    if (!p || typeof p !== "object" || typeof p.se_indisponivel !== "string") return null;
    if (!p.abaixar || !p.teste || !p.monitor || !p.monitor.horario) return null;
    return p;
  }

  function somAplicarEstado(d) {
    // assinatura sem a geração: só mexe no DOM quando algo visível mudou
    const sig = JSON.stringify([d.disponivel, d.motor_ok, d.saida_anuncio, d.padrao_windows, d.alertas, d.anuncio_em_andamento, d.preferencias]);
    if (sig === somEstadoSig) return;
    somEstadoSig = sig;
    somState.estado = d;
    somAplicarTile(pode("som") ? somTileView(d) : null); // o gerente (só "musica") não vê o tile nem abre as saídas
    somAplicarAvisos(d);
    somToasts(d);
    const prefs = somLerPrefs(d.preferencias); // o servidor ainda não manda; se passar a mandar, já funciona
    if (prefs) somPrefs = prefs;
    if (somAberto) {
      somRenderOff();
      somRenderLista();
      somRenderPrefs();
    }
  }

  async function pollSomEstado() {
    try {
      const r = await getJSON("/api/som/estado", { timeout: 6000 });
      if (r.status === 404 || (r.ok && typeof r.data.disponivel !== "boolean")) { somAplicarTile(null); return; } // servidor sem som
      if (!r.ok) throw new Error("estado");
      somState.falhas = 0;
      somAplicarEstado(r.data);
    } catch (e) {
      if (e && e.name === "AuthLockedError") return;
      somState.falhas += 1;
      // Sem resposta duas vezes seguidas: não deixa um "pronta" verde velho na tela
      if (somState.falhas === 2 && !somTile.hidden) somAplicarTile({ text: "Sem resposta do servidor", tone: "" });
    }
  }

  function somRenderOff() {
    const indisponivel = !!somState.estado && somState.estado.disponivel !== true;
    somOff.hidden = !indisponivel;
    somSteps.hidden = indisponivel;
  }

  // ---------------------------------------------------------------------
  // Passos 1 e 2: procurar e listar
  // ---------------------------------------------------------------------
  function somAtualizarBusca() {
    const rodando = somState.scanBusy || !!(somState.varredura && somState.varredura.em_andamento);
    btnSomScan.classList.toggle("is-loading", rodando);
    if (rodando) btnSomScan.setAttribute("aria-disabled", "true");
    else btnSomScan.removeAttribute("aria-disabled");
    setText(btnSomScanLabel, rodando ? "Procurando…" : "Procurar de novo");
    const n = somState.saidas.length;
    setText(somScanStatus, rodando ? "Procurando saídas…" : somState.scanned ? (n === 1 ? "1 saída na lista." : n + " saídas na lista.") : "");
  }

  async function somProcurar() {
    if (btnSomScan.getAttribute("aria-disabled") === "true") return;
    somState.scanBusy = true;
    somState.scanned = true;
    somAtualizarBusca();
    showSomListError("");
    try {
      const r = await postJSON("/api/som/descobrir", { tipos: ["local", "spotify"] });
      // 409: já havia uma busca rodando; o poll de 1 s acompanha do mesmo jeito
      if (!r.ok && r.data.codigo !== "varredura_em_andamento") showSomListError(somErro(r, "Não foi possível procurar agora."));
    } catch (e) {
      if (!e || e.name !== "AuthLockedError") showSomListError(NET_FAIL_MSG);
    } finally {
      somState.scanBusy = false;
      somAtualizarBusca();
      scheduler.kick("som-saidas");
    }
  }
  btnSomScan.addEventListener("click", somProcurar);

  function showSomListError(msg) {
    setText(somListError, msg);
    somListError.hidden = !msg;
    if (msg) showSomListOk("");
  }

  /** Confirmação dentro do diálogo (o toast pode ficar atrás da gaveta). */
  function showSomListOk(msg) {
    setText(somListOk, msg);
    somListOk.hidden = !msg;
    clearTimeout(somOkTimer);
    if (msg) somOkTimer = setTimeout(() => showSomListOk(""), 9000);
  }
  async function pollSomSaidas() {
    try {
      const r = await getJSON("/api/som/saidas", { timeout: 6000 });
      if (!r.ok || !Array.isArray(r.data.saidas)) {
        if (r.status !== 503) { showSomListError(somErro(r, "Não foi possível carregar as saídas.")); somErroDoPoll = true; }
        return;
      }
      if (somErroDoPoll) { showSomListError(""); somErroDoPoll = false; } // só apaga o erro que o próprio poll criou
      somState.varredura = r.data.varredura && typeof r.data.varredura === "object" ? r.data.varredura : null;
      somAtualizarBusca();
      const sig = JSON.stringify(r.data.saidas);
      if (sig === somListaSig) return; // nada mudou: nada de re-render
      somListaSig = sig;
      somState.saidas = r.data.saidas;
      somRenderLista();
      somAtualizarBusca();
    } catch (e) {
      if (e && e.name === "AuthLockedError") return;
      if (!somState.saidas.length) { showSomListError(NET_FAIL_MSG); somErroDoPoll = true; }
    }
  }

  /** Selos de uma linha: cada um é [texto, tom]. */
  function somSelos(s, atual) {
    const b = [];
    if (atual) b.push(["Usada para anúncios", "ok"]);
    else if (s.aprovada) b.push(["Aprovada", "info"]);
    if (s.sugestao && s.sugestao.sugerida) b.push(["Sugerida", "info"]);
    if (s.padrao_windows) b.push(["Padrão do Windows", ""]);
    switch (s.estado) {
      case "mutada": b.push(["Mutada no Windows", "warn"]); break;
      case "volume_zero": b.push(["Volume em 0%", "warn"]); break;
      case "ausente":
      case "desconectada": b.push(["Desconectada", "bad"]); break;
      case "suspensa": b.push(["Suspensa: teste de novo", "warn"]); break;
      case "em_uso_exclusivo": b.push(["Em uso exclusivo", "bad"]); break;
      case "nao_suportada": b.push(["Não suportada" + (s.motivo_nao_suportada ? ": " + s.motivo_nao_suportada : ""), "bad"]); break;
      default: break;
    }
    if (s.nome_incomum) b.push(["Nome com caracteres incomuns", "warn"]);
    return b;
  }

  function somLinha(s) {
    const atual = somEhAtual(s.sid);
    const li = somEl("li", "som-row" + (atual ? " is-current" : ""));
    li.dataset.sid = s.sid;

    const icone = somEl("span", "som-row__icon");
    icone.setAttribute("aria-hidden", "true");
    icone.appendChild(makeIcon(s.tipo === "spotify_connect" ? "music" : SOM_ICONE[s.subtipo] || "speaker"));

    const main = somEl("div", "som-row__main");
    const titulo = somEl("div", "som-row__title");
    titulo.appendChild(somEl("b", "som-row__name", somNome(s)));
    if (s.sufixo_id) titulo.appendChild(somEl("span", "som-row__suffix", s.sufixo_id)); // sempre separado do nome
    main.appendChild(titulo);
    if (s.nome_sistema) main.appendChild(somEl("span", "som-row__sys", s.nome_sistema));
    const selos = somSelos(s, atual);
    if (selos.length) {
      const bx = somEl("div", "som-row__badges");
      for (const [texto, tom] of selos) bx.appendChild(somEl("span", "badge" + (tom ? " badge--" + tom : ""), texto));
      main.appendChild(bx);
    }
    li.append(icone, main);

    if (s.tipo === "spotify_connect") {
      li.appendChild(somEl("p", "som-row__note", "Só toca música: os anúncios não saem por aqui."));
      return li;
    }
    if (s.subtipo === "hdmi") li.appendChild(somEl("p", "som-row__note", "Normalmente não vai para as caixas da loja."));
    if (!somPodeAnunciar(s)) return li;

    const acoes = somEl("div", "som-row__actions");
    const testar = somEl("button", "btn btn--ghost", "Testar");
    testar.type = "button";
    testar.dataset.act = "testar";
    testar.dataset.sid = s.sid;
    testar.setAttribute("aria-label", "Testar " + somNome(s));
    testar.disabled = !(s.estado === "disponivel" || s.estado === "mutada" || s.estado === "volume_zero" || s.estado === "em_uso_exclusivo");
    acoes.appendChild(testar);
    if (!atual && !somSoNoPc(s)) {
      const usar = somEl("button", "btn btn--primary", somSubstitui(s) ? "Usar no lugar" : "Usar");
      usar.type = "button";
      usar.dataset.act = "usar";
      usar.dataset.sid = s.sid;
      usar.setAttribute("aria-label", (somSubstitui(s) ? "Usar no lugar da saída ausente: " : "Usar para anúncios: ") + somNome(s));
      usar.disabled = !somOk(s) || s.estado === "em_uso_exclusivo";
      acoes.appendChild(usar);
    }
    li.appendChild(acoes);
    if (!atual && somSoNoPc(s)) li.appendChild(somEl("p", "som-row__note", "Para usar esta saída nos anúncios, aprove no PC do Proclamare."));
    return li;
  }

  function somRenderLista() {
    // não destrói a lista com o foco dentro de um campo (some o texto digitado)
    const ativo = document.activeElement;
    if (ativo && somList.contains(ativo) && ativo.tagName === "INPUT") { somListaPendente = true; return; }
    somListaPendente = false;
    const chaveFoco = ativo && somList.contains(ativo) && ativo.dataset ? { sid: ativo.dataset.sid, act: ativo.dataset.act } : null;
    const frag = document.createDocumentFragment();
    let total = 0;
    for (const [grupo, titulo] of SOM_GRUPOS) {
      const itens = somState.saidas.filter((s) => s.grupo === grupo);
      if (!itens.length) continue;
      total += itens.length;
      const sec = somEl("section", "som-group");
      const h = somEl("h5", "som-group__title", titulo);
      sec.appendChild(h);
      const ul = somEl("ul", "som-rows");
      for (const s of itens) ul.appendChild(somLinha(s));
      sec.appendChild(ul);
      frag.appendChild(sec);
    }
    somList.replaceChildren(frag);
    somEmpty.hidden = total > 0;
    if (chaveFoco && chaveFoco.sid) {
      const alvo = Array.from(somList.querySelectorAll("button[data-act]")).find((b) => b.dataset.sid === chaveFoco.sid && b.dataset.act === chaveFoco.act);
      if (alvo && !alvo.disabled) alvo.focus({ preventScroll: true });
    }
  }

  function somFocarLinha(sid, act) {
    const alvo = Array.from(somList.querySelectorAll("button[data-act]")).find((b) => b.dataset.sid === sid && (!act || b.dataset.act === act))
      || Array.from(somList.querySelectorAll("button[data-act]")).find((b) => b.dataset.sid === sid);
    if (alvo) alvo.focus({ preventScroll: false });
  }

  somList.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b || b.disabled || somOcupado) return;
    const s = somFind(b.dataset.sid);
    if (!s) return;
    if (b.dataset.act === "testar") somAbrirTeste(s.sid, "testar", b);
    else if (b.dataset.act === "usar") {
      if (somPrecisaTeste(s)) somAbrirTeste(s.sid, "usar", b);
      else somUsar(s, {}, b);
    }
  });

  // ---------------------------------------------------------------------
  // Escritas em /api/som/saida
  // ---------------------------------------------------------------------
  /** Envia um corpo a /saida. Devolve a resposta (ou null se a rede falhou; já avisou na tela). */
  async function somPostSaida(body, onErro) {
    if (somOcupado) return null;
    somOcupado = true;
    somList.setAttribute("aria-busy", "true");
    try {
      return await postJSON("/api/som/saida", body, { timeout: 15000 });
    } catch (e) {
      if (!e || e.name !== "AuthLockedError") onErro(NET_FAIL_MSG);
      return null;
    } finally {
      somOcupado = false;
      somList.removeAttribute("aria-busy");
    }
  }

  function somAtualizarDepois() {
    scheduler.kick("som-estado");
    scheduler.kick("som-saidas");
  }

  /** "Usar para anúncios" (ou, com saída ausente, "usar no lugar"). */
  async function somUsar(s, extra, opener) {
    const body = Object.assign({ sid: s.sid }, extra || {});
    const troca = somSubstitui(s);
    if (troca) body.aceitar_nova_ref = true;
    else body.usar_para_anuncios = true;
    let r = await somPostSaida(body, showSomListError);
    if (r && !r.ok && r.data.codigo === "nada_a_adotar") { // não havia o que substituir: usa direto
      delete body.aceitar_nova_ref;
      body.usar_para_anuncios = true;
      r = await somPostSaida(body, showSomListError);
    }
    if (!r) return false;
    if (r.ok && r.data.ok) {
      showSomListError("");
      const nome = r.data.saida && r.data.saida.apelido ? r.data.saida.apelido : somNome(s);
      const aviso = "Pronto: os anúncios vão sair em " + nome + "." + (isRemote() ? " A troca fica registrada no PC da loja." : "");
      toast(aviso, "success", { silent: true });
      showSomListOk(aviso);
      somAtualizarDepois();
      return true;
    }
    const msg = somErro(r, "Não foi possível usar esta saída.");
    if (r.status === 412 && opener) somAbrirTeste(s.sid, "usar", opener);
    else showSomListError(msg);
    if (somTestEl.hidden === false) showSomTestError(msg);
    return false;
  }

  // ---------------------------------------------------------------------
  // Passo 3: testar
  // ---------------------------------------------------------------------
  function showSomTestError(msg) {
    setText(somTestError, msg);
    somTestError.hidden = !msg;
  }

  function somLimparCooldown() {
    if (somTeste.cooldown) { clearInterval(somTeste.cooldown); somTeste.cooldown = 0; }
    btnSomPlay.disabled = false;
    btnSomAgain.disabled = false;
    setText(btnSomPlayLabel, "Tocar o bipe");
  }

  function somLimparEsquecer() {
    if (somTeste.esquecer) { clearTimeout(somTeste.esquecer); somTeste.esquecer = 0; }
    setText(btnSomForget, "Esquecer esta saída");
  }

  function somPainelSalvar(s) {
    somSave.hidden = false;
    if (!somNickname.value) somNickname.value = (s.apelido || somNome(s)).slice(0, 40);
    const so = somSoNoPc(s);
    btnSomUse.hidden = somEhAtual(s.sid) || so;
    if (so) {
      setText(somTestNeed, "Esta saída só pode ser aprovada no PC do Proclamare. Daqui você pode testá-la e dar um nome.");
      somTestNeed.hidden = false;
    }
  }

  function somAbrirTeste(sid, intent, opener, manterTentadas) {
    const s = somFind(sid);
    if (!s) return;
    somLimparCooldown();
    somLimparEsquecer();
    if (!manterTentadas) somTeste.tentadas = new Set();
    Object.assign(somTeste, { sid, intent, busy: false, sinal: null, opener: opener || somTeste.opener });
    setText(somTestName, "· " + somNome(s));
    setText(somTestNeed, SOM_MSG.teste_necessario);
    somTestNeed.hidden = intent !== "usar";
    somTestWarn.hidden = !somHorarioComercial();
    const prefs = somPrefs || SOM_PREFS_PADRAO;
    somTestDuck.checked = isRemote() ? !!prefs.teste.abaixar_musica_remoto : !!prefs.teste.abaixar_musica_local;
    somHeard.hidden = true;
    somNo.hidden = true;
    somSave.hidden = true;
    somNickname.value = "";
    setText(somTestStatus, "");
    showSomTestError("");
    btnSomPlay.classList.remove("is-loading");
    btnSomPlay.removeAttribute("aria-disabled");
    // já aprovada antes: dá para renomear sem testar de novo
    if (s.aprovada || somOuviuRecente(sid)) somPainelSalvar(s);
    btnSomUseUntested.hidden = !(!isRemote() && intent === "usar" && !somEhAtual(sid) && !somSoNoPc(s));
    btnSomForget.hidden = !(s.aprovada && !somEhAtual(sid) && !somSoNoPc(s));
    somExtra.hidden = btnSomUseUntested.hidden && btnSomForget.hidden;
    somTestEl.hidden = false;
    somTestEl.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    somTestTitle.focus({ preventScroll: true });
  }

  function somFecharTeste(devolverFoco) {
    somLimparCooldown();
    somLimparEsquecer();
    const sid = somTeste.sid;
    const act = somTeste.opener && somTeste.opener.dataset ? somTeste.opener.dataset.act : "testar";
    somTeste.sid = null;
    somTestEl.hidden = true;
    if (devolverFoco && sid) somFocarLinha(sid, act);
  }
  btnSomTestClose.addEventListener("click", () => somFecharTeste(true));

  function somCooldown(segundos) {
    somLimparCooldown();
    let falta = Math.max(1, Math.min(120, Math.round(segundos)));
    btnSomPlay.disabled = true;
    btnSomAgain.disabled = true;
    const tick = () => {
      if (falta <= 0) { somLimparCooldown(); setText(somTestStatus, "Pode testar de novo."); return; }
      setText(btnSomPlayLabel, "Aguarde " + falta + " s");
      falta -= 1;
    };
    tick();
    somTeste.cooldown = setInterval(tick, 1000);
  }

  async function somTocar() {
    if (somTeste.busy || !somTeste.sid || btnSomPlay.disabled) return;
    const sid = somTeste.sid;
    somTeste.busy = true;
    btnSomPlay.classList.add("is-loading");
    btnSomPlay.setAttribute("aria-disabled", "true");
    somHeard.hidden = true;
    somNo.hidden = true;
    showSomTestError("");
    setText(somTestStatus, "Tocando o bipe nas caixas…");
    let r = null;
    try {
      r = await postJSON("/api/som/testar", { sid, abaixar_musica: somTestDuck.checked }, { timeout: 100000 });
    } catch (e) {
      if (e && e.name === "AuthLockedError") return;
      setText(somTestStatus, "");
      showSomTestError(e && e.name === "TimeoutError" ? "O teste demorou demais. Confira a saída e tente de novo." : NET_FAIL_MSG);
    } finally {
      somTeste.busy = false;
      btnSomPlay.classList.remove("is-loading");
      btnSomPlay.removeAttribute("aria-disabled");
    }
    if (!r || somTeste.sid !== sid) return;
    if (r.ok && r.data.ok) {
      somTeste.sinal = typeof r.data.sinal_detectado === "boolean" ? r.data.sinal_detectado : null;
      setText(somTestStatus, "Bipe tocado.");
      somHeard.hidden = false;
      btnSomYes.focus({ preventScroll: true });
      return;
    }
    setText(somTestStatus, "");
    showSomTestError(somErro(r, "Não foi possível tocar o teste."));
    if (r.status === 429) somCooldown(r.retryAfter || 20);
  }
  btnSomPlay.addEventListener("click", somTocar);
  btnSomAgain.addEventListener("click", somTocar);

  btnSomYes.addEventListener("click", async () => {
    const sid = somTeste.sid;
    const s = sid && somFind(sid);
    if (!s || btnSomYes.getAttribute("aria-disabled") === "true") return;
    btnSomYes.setAttribute("aria-disabled", "true");
    const r = await somPostSaida({ sid, confirmada: true }, showSomTestError);
    btnSomYes.removeAttribute("aria-disabled");
    if (!r || somTeste.sid !== sid) return;
    if (r.ok && r.data.ok) {
      somOuviu.set(sid, Date.now());
      somHeard.hidden = true;
      somTestNeed.hidden = true;
      showSomTestError("");
      setText(somTestStatus, "Ótimo. Dê um nome a esta saída e escolha se vai usá-la para os anúncios.");
      somPainelSalvar(s);
      somNickname.focus({ preventScroll: true });
      somAtualizarDepois();
    } else {
      showSomTestError(somErro(r, "Não foi possível registrar a confirmação."));
    }
  });

  btnSomNo.addEventListener("click", () => {
    const sinal = somTeste.sinal;
    somHeard.hidden = true;
    somTeste.tentadas.add(somTeste.sid);
    setText(somSignal, "O PC enviou sinal: " + (sinal === true ? "sim" : sinal === false ? "não" : "não deu para medir"));
    somSignal.tabIndex = -1;
    const proxima = somProximaSugerida();
    btnSomNext.hidden = !proxima;
    somNo.hidden = false;
    somSignal.focus({ preventScroll: true });
  });

  /** Próxima saída que vale testar: a de maior pontuação ainda não tentada. */
  function somProximaSugerida() {
    const pontos = (s) => (s.sugestao && isNum(s.sugestao.pontos) ? s.sugestao.pontos : -999);
    const candidatas = somState.saidas.filter((s) => somPodeAnunciar(s) && (s.estado === "disponivel" || s.estado === "mutada" || s.estado === "volume_zero")
      && s.sid !== somTeste.sid && !somTeste.tentadas.has(s.sid));
    candidatas.sort((a, b) => pontos(b) - pontos(a));
    return candidatas[0] || null;
  }
  btnSomNext.addEventListener("click", () => {
    const proxima = somProximaSugerida();
    if (!proxima) { btnSomNext.hidden = true; return; }
    somAbrirTeste(proxima.sid, somTeste.intent, somTeste.opener, true);
  });

  /** Apelido digitado: sem caracteres de controle, espaços normalizados, até 40. */
  function somApelidoLimpo() {
    return somNickname.value.replace(/[\p{C}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  }

  btnSomUse.addEventListener("click", async () => {
    const s = somTeste.sid && somFind(somTeste.sid);
    if (!s || btnSomUse.getAttribute("aria-disabled") === "true") return;
    const apelido = somApelidoLimpo();
    const extra = apelido && apelido !== (s.apelido || "") ? { apelido } : {};
    btnSomUse.setAttribute("aria-disabled", "true");
    btnSomUse.classList.add("is-loading");
    const ok = await somUsar(s, extra, null);
    btnSomUse.removeAttribute("aria-disabled");
    btnSomUse.classList.remove("is-loading");
    if (ok) somFecharTeste(true);
  });

  btnSomName.addEventListener("click", async () => {
    const s = somTeste.sid && somFind(somTeste.sid);
    if (!s) return;
    const apelido = somApelidoLimpo();
    if (!apelido) { showSomTestError("Digite um nome de 1 a 40 caracteres."); somNickname.focus(); return; }
    const r = await somPostSaida({ sid: s.sid, apelido }, showSomTestError);
    if (!r) return;
    if (r.ok && r.data.ok) {
      toast("Nome guardado.", "success", { duration: 2400 });
      showSomTestError("");
      somAtualizarDepois();
    } else {
      showSomTestError(somErro(r, "Não foi possível guardar o nome."));
    }
  });

  btnSomUseUntested.addEventListener("click", async () => {
    const s = somTeste.sid && somFind(somTeste.sid);
    if (!s) return;
    if (await somUsar(s, {}, null)) somFecharTeste(true);
  });

  btnSomForget.addEventListener("click", async () => {
    const s = somTeste.sid && somFind(somTeste.sid);
    if (!s) return;
    if (!somTeste.esquecer) { // primeiro toque só pede confirmação
      setText(btnSomForget, "Toque de novo para esquecer");
      somTeste.esquecer = setTimeout(somLimparEsquecer, 4000);
      return;
    }
    somLimparEsquecer();
    const r = await somPostSaida({ sid: s.sid, esquecer: true }, showSomTestError);
    if (!r) return;
    if (r.ok && r.data.ok) {
      toast("Saída esquecida.", "success", { duration: 2400 });
      somFecharTeste(false);
      somAtualizarDepois();
    } else {
      showSomTestError(somErro(r, "Não foi possível esquecer esta saída."));
    }
  });

  // ---------------------------------------------------------------------
  // Passo 5: preferências (recolhidas)
  // ---------------------------------------------------------------------
  function somRenderPrefs() {
    const p = somPrefs || SOM_PREFS_PADRAO;
    prefNote.hidden = somPrefs !== null;
    const remoto = isRemote();
    somPrefsEl.querySelectorAll('input[name="pref-se-indisponivel"]').forEach((r) => {
      r.checked = r.value === p.se_indisponivel;
      if (r.value === "padrao_windows") r.disabled = remoto;
    });
    setText(prefFallbackWindowsHint, remoto
      ? "Só pode ser escolhido no PC da loja."
      : "Atenção: pode ser o monitor, não as caixas da loja.");
    prefFallbackWindows.classList.toggle("is-disabled", remoto);
    const marcar = (id, valor) => { const c = $(id); if (c.checked !== !!valor) c.checked = !!valor; };
    marcar("pref-abaixar-spotify", p.abaixar.spotify_api);
    marcar("pref-abaixar-youtube", p.abaixar.youtube);
    marcar("pref-teste-remoto", p.teste.abaixar_musica_remoto);
    marcar("pref-teste-local", p.teste.abaixar_musica_local);
    marcar("pref-monitor-ativo", p.monitor.ativo);
    if (document.activeElement !== prefSilencio) prefSilencio.value = String(p.monitor.alerta_silencio_min);
    if (document.activeElement !== prefHorIni) prefHorIni.value = p.monitor.horario.inicio;
    if (document.activeElement !== prefHorFim) prefHorFim.value = p.monitor.horario.fim;
  }

  function showPrefError(msg) {
    setText(prefError, msg);
    prefError.hidden = !msg;
  }

  /** Envia um merge parcial; as gravações saem uma depois da outra (sem corrida). */
  function somSalvarPref(corpo) {
    somPrefsFila = somPrefsFila.then(async () => {
      try {
        const r = await postJSON("/api/som/preferencias", corpo, { timeout: 10000 });
        if (r.ok && r.data.ok) {
          const novas = somLerPrefs(r.data.preferencias);
          if (novas) somPrefs = novas;
          showPrefError("");
          setText(prefStatus, "Salvo.");
          clearTimeout(somPrefTimer);
          somPrefTimer = setTimeout(() => setText(prefStatus, ""), 3000);
        } else {
          setText(prefStatus, "");
          showPrefError(somErro(r, "Não foi possível salvar a preferência."));
        }
      } catch (e) {
        if (!e || e.name !== "AuthLockedError") { setText(prefStatus, ""); showPrefError(NET_FAIL_MSG); }
      }
      somRenderPrefs(); // volta ao que o servidor confirmou
    });
  }

  somPrefsEl.addEventListener("change", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement)) return;
    if (t.name === "pref-se-indisponivel") { somSalvarPref({ se_indisponivel: t.value }); return; }
    if (t.type === "checkbox" && t.dataset.pref) {
      const [grupo, chave] = t.dataset.pref.split(".");
      somSalvarPref({ [grupo]: { [chave]: t.checked } });
      return;
    }
    if (t === prefSilencio) {
      const n = Number(prefSilencio.value);
      if (prefSilencio.value.trim() === "" || !Number.isInteger(n) || n < 1 || n > 240) {
        showPrefError("Use um número inteiro de 1 a 240 minutos.");
        somRenderPrefs();
        return;
      }
      somSalvarPref({ monitor: { alerta_silencio_min: n } });
      return;
    }
    if (t === prefHorIni || t === prefHorFim) {
      const re = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (!re.test(prefHorIni.value) || !re.test(prefHorFim.value)) {
        showPrefError("Informe o começo e o fim no formato 00:00.");
        return;
      }
      somSalvarPref({ monitor: { horario: { inicio: prefHorIni.value, fim: prefHorFim.value } } });
    }
  });

  // ---------------------------------------------------------------------
  // Abrir/fechar o assistente (o diálogo de Configurações é o mesmo)
  // ---------------------------------------------------------------------
  function somAoAbrir(focarSecao) {
    somAberto = true;
    somListaSig = "";
    showSomListError("");
    showPrefError("");
    setText(prefStatus, "");
    somTestEl.hidden = true;
    somTeste.sid = null;
    somRenderOff();
    somRenderLista();
    somRenderPrefs();
    somAtualizarBusca();
    scheduler.kick("som-saidas"); // mostra o cache logo ao abrir
    if (focarSecao) {
      requestAnimationFrame(() => {
        somSection.scrollIntoView({ block: "start" });
        somTitle.focus({ preventScroll: true });
      });
    }
  }

  function somAoFechar() {
    somAberto = false;
    somLimparCooldown();
    somLimparEsquecer();
    somTestEl.hidden = true;
    somTeste.sid = null;
    somTeste.busy = false;
    somNickname.value = "";
    somList.replaceChildren();
  }
  settingsDialog.addEventListener("close", somAoFechar);

  /** Recomeça do zero (login novo ou sessão que voltou). */
  function somReiniciar() {
    somState.estado = null;
    somState.falhas = 0;
    somEstadoSig = "";
    somAvisosSig = "";
    somAplicarTile(null);
    somNotices.hidden = true;
    somNotices.replaceChildren();
  }

  // Ao voltar o foco numa lista que ficou pendente (campo de texto), atualiza.
  somList.addEventListener("focusout", () => { if (somListaPendente) setTimeout(somRenderLista, 0); });

  // ======================================================================
  // 18. Inicialização
  // ======================================================================
  if (!engineGroup.value) engineGroup.set("auto", true);
  vozHabilitar(); // v2.8: tudo desligado até a 1ª leitura da voz da loja
  updateSpeedLabel();
  updateCounter();
  renderHistory(false);

  const savedSource = store.get(LS.source);
  sourceGroup.set(savedSource === "youtube" || savedSource === "musicas" ? savedSource : "spotify", true);
  handleSpotifyRedirectBack(); // pode forçar aba Música + fonte Spotify
  tabGroup.set(activeTab, true);

  // ---- Tudo que fala com o servidor começa aqui (só depois da porta de PIN) ----
  function startApp() {
    const tocadorJaTocava = tocadorSobrevivendo && ytMode === "player"; // v2.8: o Tocador seguiu tocando atrás da porta
    authLocked = false;
    tocadorSobrevivendo = false;
    // v2.8: a interface do perfil já foi aplicada no enterApp(), ANTES das tarefas (área escondida = poller
    // desligado pelo enabled())
    sp.connected = null; // reavalia o Spotify do zero (inclusive após novo login)
    // as assinaturas de render valem só para a sessão anterior: força o primeiro desenho a escrever
    sp.lampSig = sp.noticeSig = sp.calloutSig = sp.alertSig = SIG_REINICIO;
    sp.reason = null;
    sp.problem = null;
    sp.volPend = false;
    showSpotifyState("loading");
    setYoutubeLamp("unknown");
    setLamp(lampInternetBulb, "off");
    setText(lampInternetLabel, "Verificando…");

    // Modo salvo neste navegador (padrão: controle remoto). v2.8: o Tocador só vale no PC das caixas ou para quem
    // tem "musica" (um funcionário pela rede nunca vira tocador); se ele já tocava atrás da porta, segue sem reiniciar.
    const savedMode = store.get(LS.ytMode) === "player" && (auth.local || pode("musica")) ? "player" : "control";
    if (!(tocadorJaTocava && savedMode === "player")) applyYoutubeMode(savedMode, false);
    syncPanes();

    // Tarefas de polling (todas passam pelo agendador único)
    scheduler.add("status", pollStatus, 15000, { immediate: true });
    // Segurança (v2.7.1): selo de alerta no botão de Configurações, só no PC da loja; pausa com a aba oculta
    scheduler.add("seg", refreshLocalAuthInfo, 60000, { enabled: () => auth.supported && auth.local && pode("seguranca") && !authLocked && !settingsDialog.open });
    // v2.8: PC das caixas em modo contas: depois de 5 min sem uso, confere se a sessão acabou (tela de entrar na hora)
    scheduler.add("sessao-ociosa", conferirSessaoOciosa, 15000, { enabled: () => auth.modoContas && auth.local });
    // Som da loja: tile a cada 10 s; a lista do assistente a 1 s, só com o diálogo aberto (v2.8: só com "som")
    somReiniciar();
    scheduler.add("som-estado", pollSomEstado, 10000, { immediate: true, enabled: () => pode("som") || pode("musica") });
    scheduler.add("som-saidas", pollSomSaidas, 1000, { enabled: () => somAberto && pode("som") });
    scheduler.add("spotify-now", pollSpotifyNow, 4000, { enabled: spotifyActive });
    // Reconfere a conexão do Spotify (falha transitória no 1º carregamento, token revogado, login em outro PC)
    // (a linha de status do topo é visível em qualquer aba/fonte, então a lâmpada não pode ficar velha)
    scheduler.add("spotify-status", refreshSpotifyStatus, 15000, { enabled: () => pode("musica") });
    scheduler.add("yt-state", pollYoutubeState, 4000, { enabled: youtubeActive, immediate: true });
    // Com o YouTube fora de vista, só confere a lâmpada "Tocador YouTube" com calma
    // (v2.8: sem "musica" só na aba Tocador do PC das caixas, que precisa da fila do servidor para avançar direito)
    scheduler.add("yt-lamp", pollYoutubeState, 15000, { enabled: ytLampAtivo, immediate: true });
    // O tocador NUNCA pausa em segundo plano: precisa obedecer comandos e manter o heartbeat.
    // (v2.8: sem checar perfil: no PC das caixas a aba Tocador toca para qualquer pessoa logada, ou sem ninguém)
    scheduler.add("yt-heartbeat", pushYoutubeState, 3000, { always: true, immediate: true, enabled: () => ytMode === "player" });
    // Minhas músicas: só confere a pasta enquanto a lista está à vista (a versão muda -> recarrega)
    scheduler.add("lib", libPoll, 15000, { enabled: libActive, immediate: true });
    // Voz da loja (v2.8): lê agora e relê a cada minuto (pausa com a aba oculta e enquanto há mudança a gravar)
    scheduler.add("voz", vozCarregar, VOZ_POLL_MS, { immediate: true, enabled: () => pode("voz") && !vozOcupada() });
    // Mensagens prontas (v2.5): lê agora e relê a cada minuto, pausado com a aba oculta e com o editor aberto
    // Teste das caixas (v2.8.10): todos os perfis leem o estado (parado ~4 s, tocando 2 s); pausa com a aba oculta
    scheduler.add("teste-caixas", testePoll, 2000, { immediate: true, enabled: () => !authLocked });
    scheduler.add("mensagens", refreshMessages, MSG_POLL_MS, { immediate: true, enabled: () => !msgsDialog.open });
    // Listas (v2.6): só com a biblioteca à vista (a versão do arquivo muda quando outro aparelho edita)
    scheduler.add("lib-lists", listsPoll, 20000, { enabled: libActive, immediate: true });
    // Programação (v2.6): a cada 5 s com o bloco à vista; fora de vista só confere de vez em quando (avisos e o ponto da aba)
    scheduler.add("prog", progPoll, PROG_POLL_MS, { enabled: progVisible, immediate: true });
    scheduler.add("prog-bg", progPoll, PROG_BG_POLL_MS, { enabled: () => pode("programacao") && !progVisible(), immediate: true });
    // Playlists salvas do Spotify (v2.7): só com a área do Spotify à vista; some sozinho se o servidor não tiver a função
    scheduler.add("sp-atalhos", saTask, SA_POLL_MS, { enabled: () => spotifyActive() && !sa.missing, immediate: true });

    if (pode("musica")) {
      refreshSpotifyStatus();
      finishSpotifyRedirectBack();
    }

    // O script da API do YouTube é "defer" e roda depois deste arquivo; se por
    // algum motivo ele já estiver pronto, cria o player agora.
    if (ytMode === "player") ensureYoutubePlayer();
    maybeShowPinHint();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      scheduler.refresh();
    } else {
      scheduler.wake(); // refresh imediato ao voltar para a aba
      ensureProgressLoop();
      if (auth.modoContas) conferirConta(); // v2.8: outra aba pode ter entrado com outra conta (ou saído)
    }
    tlRefresh();
  });
  window.addEventListener("online", () => scheduler.kick("status"));
  tabModeMQ.addEventListener("change", () => {
    scheduler.refresh();
    scheduler.wake();
    ensureProgressLoop();
  });

  // Antes de qualquer poll/agendador/YouTube: pergunta ao servidor se este aparelho pode entrar.
  boot();
})();
