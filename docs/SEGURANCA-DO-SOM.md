# Segurança do som: recomendações para proteger caixas e amplificadores

Este guia é para quem usa o Proclamare no dia a dia e para o técnico que cuida da mesa e dos amplificadores da loja.
São recomendações preventivas, para dar mais segurança e vida útil às caixas e aos amplificadores.

## Resumo em 30 segundos

1. **O Proclamare não mexe no ganho da mesa nem dos amplificadores, nem no volume do Windows.** Quem protege o
   equipamento de verdade é o ganho bem regulado: as **luzinhas vermelhas de "clip"/"peak" nunca devem acender**.
2. **Deixe os volumes do painel em até 50%.** Acima de 50% o painel avisa e trava; acima de 70% o aviso fica vermelho.
3. **O que mais esquenta o amplificador é música alta tocando o dia inteiro**, não a voz dos anúncios.
4. **Evite os sons da lista "Não recomendados"** abaixo, principalmente em volume alto e por muito tempo.
5. **Amplificador precisa respirar:** nada de armário fechado, aparelhos empilhados ou ventoinha suja.

## O que o Proclamare faz para proteger o som

| Proteção | Como funciona |
|---|---|
| Sinetas suaves | Sem distorção e com metade do volume máximo das versões antigas (cerca de 10 dB abaixo). |
| Limite de segurança da voz | A fala dos anúncios passa por um filtro que corta os agudos fortes (acima de 6 kHz) e por um limitador que segura os picos em -6 dB, para mais segurança das caixas e dos amplificadores. Está **sempre ligado quando o Proclamare inicia** (desde a v2.8.14 ele não fica gravado: reiniciar religa). Só o administrador pode tirá-lo (**Voz da loja > Volumes > Limite de segurança**): ao desmarcar aparece um aviso de risco e o limite só sai no botão **Sim, tirar o limite**. **Sem o limite** a equalização e o reforço continuam valendo, mas sem o teto de -6 dB e sem o corte de agudos: ajustes altos distorcem e podem **danificar amplificadores e tweeters**, e o painel mostra um aviso vermelho enquanto ele estiver desligado. Religue assim que terminar o teste. Não vale para as sinetas, os áudios agendados nem para a música. |
| Volumes começam baixos | Aviso 30%, voz 50%, áudios agendados 50%, música do Tocador 50%. |
| Duas travas em todo volume | Para em 50% (aviso amarelo) e em 70% (aviso vermelho sobre as luzinhas de clip). Para passar, é preciso arrastar de novo. |
| Quem pode mexer | Voz, aviso e áudios agendados: só o administrador. Música: gerente e administrador. |
| Spotify vigiado | Se alguém subir o volume pelo aplicativo do Spotify acima do limite, o Proclamare baixa sozinho (inclusive com o painel fechado). |
| Música baixa no anúncio | Durante o anúncio a música abaixa e depois volta, nunca acima do limite. |
| Entrada suave | Todo som do Proclamare começa com uma subida curta, sem "estalo" nas caixas (exceto a voz do Windows no modo offline). |
| Registro | Cada vez que alguém passa de 70% fica anotado no histórico de segurança (só o número). |

**O que o Proclamare NÃO controla:** o ganho da mesa e dos amplificadores, o volume do Windows, o volume que alguém
coloca direto em outro programa (VLC, navegador fora do painel) e a energia elétrica da loja.

## Sons NÃO recomendados

Estes sons exigem muito mais dos amplificadores e dos tweeters (os alto-falantes de agudo). Evite tocá-los pelo
Proclamare, principalmente em volume alto ou por muito tempo:

1. **Vídeos "bass boosted", "earrape", "volume máximo", "8D" e remixes com grave exagerado.** São feitos de propósito
   para soar distorcidos e altos; o amplificador trabalha no limite o tempo todo.
2. **Tons de teste e "frequências"**: vídeos de "som para limpar alto-falante", "tom de X Hz", varreduras de frequência
   (sweep), ruído branco/rosa, apitos e tons agudos contínuos. Um tom puro e contínuo concentra toda a energia num ponto
   e esquenta tweeter e amplificador muito mais que música.
3. **Sirenes, alarmes e efeitos sonoros estridentes** (buzinas, apitos, alarmes de incêndio de vídeo), sobretudo
   repetidos ou em sequência.
4. **Áudios já distorcidos ou "estourados"**: gravações feitas com o celular colado na boca, áudio de WhatsApp gritado,
   gravações de rádio com chiado alto, MP3 de qualidade muito baixa. A distorção que já está no arquivo vira energia
   aguda nas caixas.
5. **Músicas muito comprimidas tocando o dia inteiro em volume alto** (boa parte do pop, funk e eletrônica atual é
   "masterizada" para soar alta o tempo todo). Não é proibido, mas é o que mais esquenta: mantenha a música em até 50%.
6. **Áudios agendados longos em volume alto** (a Programação aceita até 10 minutos por áudio). Prefira o "Volume dos
   áudios agendados" em até 50%.
7. **Gravações com graves muito fortes e contínuos** (batidas eletrônicas, "subgrave") em caixas pequenas, que não foram
   feitas para isso.

## Sons recomendados

- Músicas ambiente, MPB, instrumental, playlists de "música para loja/restaurante".
- MP3 de boa qualidade (192 a 320 kbps) ou FLAC.
- Arquivos **normalizados** (veja abaixo) e sem distorção.
- Anúncios curtos e claros (a voz da loja já é calibrada).

## Como preparar um áudio para a Programação

Antes de colocar um arquivo novo (vinheta, oração, comunicado gravado) em "Minhas músicas" para tocar num horário:

1. Abra o arquivo no **Audacity** (gratuito).
2. Selecione tudo (Ctrl+A) e use **Efeito > Normalizar**, com "pico máximo" em **-3 dB** (ou **Efeito > Normalização de
   volume** com **-16 LUFS**).
3. Escute: se houver chiado, estalo ou distorção, prefira outra gravação.
4. Exporte em MP3 (192 kbps ou mais).
5. No painel, deixe o "Volume dos áudios agendados" em até 50% e use "Tocar agora" para conferir com alguém perto das
   caixas.

## Para o técnico: mesa e amplificadores

1. **Ganho (gain staging):** com o Windows num volume fixo (ex.: 80%) e o Proclamare em 50%, toque o som **mais alto**
   que a loja usa (normalmente a música) e regule a mesa e os amplificadores para o volume desejado **sem** acender as
   luzes de clip/peak. Confira também com a sineta ("Ouvir") e um anúncio.
2. **Luzes de clip:** se acenderem, baixe o ganho, não o contrário. Clip constante gera distorção, aquece o amplificador e
   pode queimar tweeters.
3. **Ventilação:** amplificadores fora de armário fechado, sem empilhar, com espaço atrás e dos lados, ventoinhas limpas.
4. **Uso contínuo:** o som da loja toca o dia todo; um amplificador trabalhando no limite por horas esquenta muito mais.
   Prefira volume menor e mais caixas a um amplificador no máximo.
5. **Manutenção:** capacitores estufados ou derretidos e resistores queimados costumam indicar calor excessivo, idade ou
   defeito na fonte/saída. Na troca, use capacitores de **105 °C** e confira se o amplificador não está oscilando.
6. **Energia:** use estabilizador/filtro de linha adequado e ligue os amplificadores por último (desligue primeiro).

## Sinais de alerta: desligue e chame o técnico

- Cheiro de queimado, fumaça ou estalos.
- Som distorcido mesmo em volume baixo.
- Amplificador muito quente ao toque ou desligando sozinho (proteção térmica).
- Luz de clip/proteção acesa o tempo todo.
- Uma caixa sem agudo (tweeter pode ter queimado).

## Fontes

- Clipping e aquecimento: [Wikipedia: Clipping (audio)](https://en.wikipedia.com/wiki/Audio_clipping),
  [EAW: Power Handling (PDF)](https://eaw.com/wp-content/uploads/2020/12/Power_Handling.pdf).
- Fala x música e potência média: [Crown CH4, manual](https://www.manualsdir.com/manuals/66525/crown-audio-ch4.html),
  [Crown K Series](https://www.aetechron.com/crownservice/lit/Tour/K-Series-Calculated-Data.pdf),
  [Analog Devices: thermal test](https://www.analog.com/jp/resources/technical-articles/tv-audio-amplifiers8212thermal-test-considerations-for-slim-systems.html).
- Resistores e capacitores: [DIYAudio: Zobel](https://www.diyaudio.com/community/threads/hi-end-woofer-amplifier-problem-zobel-in-flame.300105),
  [DIYAudio: capacitores da fonte](https://www.diyaudio.com/community/threads/what-causes-rail-capacitors-to-swell-and-split-open.86688).
- Nível da música no YouTube: [Meterplugs: YouTube -14 LUFS](https://meterplugs.com/blog/2019/09/18/youtube-changes-loudness-reference-to-14-lufs.html).
