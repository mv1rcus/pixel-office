# pixel office

**🇬🇧 [Read in English](README.md)** · 🇧🇷 Português

> Um escritório em pixel art onde seus agentes de IA viram personagens animados — Claude Code, Gemini CLI, Codex, Cursor, Qwen Code, Copilot CLI, Crush e OpenCode, todos no mesmo escritório, direto do navegador (até do celular).

![pixel office animado](docs/assets/office.gif)

![10 estilos de escritório](docs/assets/styles.gif)

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Node 18+](https://img.shields.io/badge/node-18%2B-blue.svg)
![zero dependencias](https://img.shields.io/badge/depend%C3%AAncias-0-brightgreen.svg)
[![demo ao vivo](https://img.shields.io/badge/demo-ao%20vivo-purple.svg)](https://mv1rcus.github.io/pixel-office/demo/)

Cada agente senta na sua mesa e trabalha de verdade: **digita** quando está escrevendo código, **lê** quando está pesquisando, mostra **!** quando precisa da sua aprovação e **✓** quando termina. A tela do monitor muda de cor com o status. Agente novo entra pela porta e senta numa mesa livre.

Quando fica **ocioso**, o boneco levanta da mesa e vai se divertir na **sala de jogos** (sinuca, pebolim, fliperama, videogame, ping-pong, sofá) — e volta pro lugar quando o trabalho retoma. Agentes também podem **conversar por balões de fala** (evento `say`).

E mais:

- **Toque num boneco** pra ver o que ele está fazendo agora: ferramenta, arquivo e há quanto tempo.
- **Placar do dia** 🏆: quanto tempo cada agente trabalhou x jogou.
- **Aviso de aprovação** 🔔: som, título piscando e notificação quando um agente levanta o `!`.
- **Dia e noite** 🌓: o escritório segue o relógio — de noite as luzes acendem, os monitores brilham e o neon fica mais forte.
- **Temas sazonais** 🎀: Natal, Ano Novo, Carnaval, Páscoa, Festa Junina e Halloween, trocando sozinho pela data (ou escolha manualmente).
- **Modo TV** 📺: tela cheia só com o escritório.
- **Visual personalizado** 🎨: mude cabelo, roupa, boné e acessório de cada agente pela página.
- **10 estilos de escritório** 🏢: startup, hacker neon, cafeteria, espaço, praia, floresta zen, cyberpunk, biblioteca, fundo do mar e velho oeste — cada um muda parede, piso, janelas e decoração.
- **Novo agente pela página** ➕: escolha a IA, a pasta e a tarefa e o agente já aparece no escritório (ligue com `OFFICE_ALLOW_LAUNCH=1`).
- **Pet do escritório** 🐾: gato ou cachorro (várias cores) passeando pelo corredor, tirando sonecas e dormindo de noite.
- **Festinha de pizza** 🍕: de surpresa, chega uma entrega e quem está de bobeira vai comer junto no corredor.
- **Comemoração de entrega** 🎉: chuva de confete quando um agente termina uma tarefa.
- **Sons opcionais** 🔊: teclado, bolinha de sinuca e sininho de tarefa pronta — desligados por padrão, liga no botão.
- **Compartilhar** 📤: imagem (PNG) ou vídeo de 4s do escritório direto pro WhatsApp, ou baixa o arquivo.
- **Galeria da comunidade** 🏙: exporte seu escritório em JSON, importe o dos outros e mande o seu por pull request pra pasta [`docs/gallery/`](docs/gallery/).

O escritório é dividido em **salas configuráveis** (ex.: Código, Design, Jogos) — cada agente senta na sala dele. A aparência dos bonecos é gerada do id do agente: tons de pele, 5 cabelos, cores de roupa e acessórios (boné, fone, óculos), tudo procedural. A decoração é sua: **catálogo de 19 objetos** e modo edição com arrastar-e-soltar, direto do celular.

Inspirado no [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) (MIT), mas feito do zero para ser **multi-IA desde o primeiro dia** e com **arte 100% procedural** (nenhum asset copiado, zero problema de licença).

## Demo ao vivo (sem configurar nada)

**👉 [mv1rcus.github.io/pixel-office/demo/](https://mv1rcus.github.io/pixel-office/demo/)**

A pasta [`docs/demo/`](docs/demo/) é uma simulação 100% client-side com agentes falsos de vários tipos trabalhando, pedindo aprovação, conversando e indo jogar — pra entender o conceito em 10 segundos.

No seu fork: Settings → Pages → *Deploy from a branch* → pasta **`/docs`** → sua demo fica em `https://SEU_USUARIO.github.io/pixel-office/demo/`.

## IAs suportadas

| IA | Como conecta | Status |
|---|---|---|
| Claude Code | hooks em `~/.claude/settings.json` | ✅ completo |
| Gemini CLI | hooks em `~/.gemini/settings.json` | ✅ completo |
| Codex CLI (ChatGPT) | `.codex/hooks.json` | ✅ completo |
| Cursor | `.cursor/hooks.json` (funciona até em cloud agents) | ✅ completo |
| Qwen Code | hooks em `~/.qwen/settings.json` (mesmo formato do Claude) | ✅ completo |
| Copilot CLI (GitHub) | `~/.copilot/hooks/pixel-office.json` | ✅ completo |
| Chat web (ChatGPT/Grok/Gemini site) | não expõe eventos de agente | ❌ sem suporte |
| Aider | só notificação "esperando você" | ⚠️ parcial |
| Goose | ferramentas via MCP; o agente não emite ciclo de vida | ❌ sem suporte |
| OpenCode | plugin JS em `~/.config/opencode/plugins/` | ✅ completo |
| Crush | hooks em `~/.config/crush/crush.json` | ✅ completo |

Adicionar uma nova IA = ensinar o hook dela a mandar um POST. Ver [Formato do evento](#formato-do-evento).

## Instalação rápida (um comando, hooks configurados sozinhos)

**1. Sobe o servidor** (só precisa de Node 18+, nenhuma dependência):

```bash
npx github:mv1rcus/pixel-office start
# imprime: pixel-office on http://0.0.0.0:8787/?token=SEU_TOKEN  ← abra essa URL
```

**2. Liga suas IAs** (num segundo terminal, ou depois):

```bash
npx github:mv1rcus/pixel-office init
```

O `init` pergunta a URL e o token e **grava os hooks nas configs das IAs que você tiver** (Claude Code, Gemini CLI, Codex, Cursor, Qwen Code, Copilot CLI, Crush, OpenCode), sem apagar nada do que já existe. Rodar de novo só atualiza as entradas do pixel-office. Também funciona não-interativo: `npx github:mv1rcus/pixel-office init --url http://SEU_SERVIDOR:8787 --token SEU_TOKEN --all --yes`.

**Nunca usou Node?** Guia do zero:

1. Instale o Node 18+ (nodejs.org, botão LTS — ou `brew install node` no Mac).
2. Rode o comando **1** acima e deixe a janela aberta: é o servidor.
3. Abra no navegador a URL que ele imprimiu (no celular da mesma Wi-Fi, use o IP do computador no lugar de `localhost`).
4. Rode o comando **2** pra ligar suas IAs e pronto: cada agente vira um boneco.
5. Sem PC? O servidor roda em qualquer free tier (Render, Fly, Oracle Cloud) e os CLIs rodam no GitHub Codespaces — veja [Sem PC (só celular)](#sem-pc-só-celular).

Prefere configurar na mão? Ver [Ligando cada IA](#ligando-cada-ia).


## Deploy (abrir de qualquer lugar, inclusive do iPhone)

O servidor é um Node sem dependências, então roda em qualquer hospedagem de container:

- **Render (1 clique):** [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/mv1rcus/pixel-office) — o `render.yaml` cria o serviço e gera o `OFFICE_TOKEN`. Abra `https://SEU-APP.onrender.com/?token=SEU_TOKEN` (o token está em *Environment*). No plano grátis o serviço dorme sem uso e o histórico é apagado ao reiniciar.
- **Fly.io:** `fly launch --copy-config --now` e depois `fly secrets set OFFICE_TOKEN=$(openssl rand -base64 18)`. O `fly.toml` já monta um volume em `/data` pra guardar salas, layout e histórico.
- **Qualquer Docker:** `docker build -t pixel-office . && docker run -p 8787:8787 -e OFFICE_TOKEN=um-segredo -v office-data:/data pixel-office`.
- **GitHub Codespaces:** o `.devcontainer/` sobe o servidor sozinho na porta 8787.
- **Cloudflare:** não serve para o servidor (Workers não rodam esse Node com SSE e arquivos). A **demo estática** pode ficar no Cloudflare Pages ou no GitHub Pages.

Nos CLIs, aponte `OFFICE_URL` para a URL pública e `OFFICE_TOKEN` para o token (ou `npx github:mv1rcus/pixel-office init --url https://SEU-APP --token SEU_TOKEN --all --yes`).

## Novo agente pela página

Com `OFFICE_ALLOW_LAUNCH=1` no servidor aparece o botão **➕**: escolha a IA (Claude Code, Gemini, Codex, Qwen, Copilot, OpenCode ou Crush), a pasta, a sala e a tarefa. O servidor roda a IA em modo "uma tarefa e sai" (`claude -p`, `gemini -p`, `codex exec`…) naquela pasta, já ligada ao escritório, e o boneco entra na sala.

![formulário de novo agente](docs/assets/launch-sheet.png)

**Segurança:** quem entra na página passa a poder rodar comandos na máquina do servidor, então é **desligado por padrão**. Só liga em servidor seu. Só deixa abrir pastas dentro de `OFFICE_LAUNCH_ROOT` (padrão: sua pasta pessoal), só roda as IAs da lista fixa, sem shell (a tarefa vai como argumento), no máximo 5 ao mesmo tempo.

## Salas

Até 4 salas, cada uma com 2 mesas. Dois jeitos de configurar:

1. **Pela página**: botão `⚙ salas` (funciona no celular) — adicionar, remover, renomear e trocar a cor de cada sala. Salva no servidor e todo mundo vendo a página recebe na hora.
2. **Por arquivo**: copie `rooms.json.example` para `rooms.json` e edite (id, nome, cor). O servidor lê ao iniciar.

Uma sala pode ser marcada como `"kind": "games"` — ela vira a **sala de jogos**: sem mesas, e pra lá que os agentes ociosos vão se divertir. Ninguém trabalha sentado nela.

Para mandar um agente para uma sala, use a variável `OFFICE_ROOM` no ambiente onde o CLI roda (ou o campo `room` no evento):

```bash
export OFFICE_ROOM=design   # ids do rooms.json; sala desconhecida cai na primeira
```

## Objetos e modo edição

Botão `✏️ editar` na página: catálogo com 19 objetos procedurais — cadeira, **cadeira gamer**, planta, estante, impressora, bebedouro, quadro-branco, quadro, tapete, sofá, puff, geladeira, máquina de café, sinuca, pebolim, fliperama, TV, ping-pong e neon. Toque no objeto, toque no lugar; arraste pra mover; apague o selecionado. Salva no servidor (`layout.json`) e sincroniza com todo mundo na hora.

## Agentes conversando (balões)

Sempre visível na demo. No uso real, o escritório **não inventa conversa**: balões só aparecem quando um evento `say` chega — o que cada IA consegue mandar de verdade:

| IA | Balão com as palavras reais do agente | Como |
|---|---|---|
| Claude Code | ✅ | hook `Stop` recebe `transcript_path` — [`hooks/examples/claude-say-stop.js`](hooks/examples/claude-say-stop.js) lê a última mensagem do assistente e posta |
| Codex CLI | ✅ | `notify` no `config.toml` recebe JSON com `last-assistant-message` — [`hooks/examples/codex-say-notify.js`](hooks/examples/codex-say-notify.js) |
| Gemini CLI | ⚠️ manual | hooks cobrem ferramentas/sessão; balão via `say` manual (abaixo) |
| Cursor | ⚠️ manual | idem |
| Qwen Code | ⚠️ manual | idem |
| Copilot CLI | ⚠️ manual | idem |

Envio manual (ou por orquestradores tipo tmux/CI):

```bash
curl -X POST $OFFICE_URL/api/events -H "Authorization: Bearer $OFFICE_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"provider":"claude","sessionId":"abc123","kind":"say","message":"revisando seu PR"}'
# ou: OFFICE_SAY="terminei!" node hooks/hook.js claude say
```

O balão fica ~6s sobre a cabeça do agente, na mesa ou na sala de jogos.

## Como funciona

```
Claude Code ─┐
Gemini CLI  ─┤
Codex CLI   ─┤  hooks (HTTP POST /api/events)
Cursor      ─┤          │
Qwen Code   ─┤
Copilot CLI ─┘          ▼
                pixel-office server (Node, zero deps)
                        │  SSE /api/stream
                        ▼
               página web (canvas, mobile-first)
```

Cada CLI de IA tem um sistema de **hooks**: scripts que rodam em eventos do agente (início de sessão, uso de ferramenta, pedido de permissão, fim do turno). O hook universal [`hooks/hook.js`](hooks/hook.js) normaliza o evento e manda pro servidor, que transmite o estado pra página em tempo real.

## Rodando

Requisito: Node.js 18+. Nenhuma dependência pra instalar.

```bash
npm start
# imprime: pixel-office on http://0.0.0.0:8787/?token=SEU_TOKEN
```

Abra a URL no navegador (celular incluso, dá pra adicionar à tela de início como app). O `token` é obrigatório para ver e para os hooks postarem — trate a URL como segredo.

### Login sem token na URL (recomendado)

Na primeira visita com `?token=...`, a página troca o token por um cookie de sessão (`POST /api/session` com `Authorization: Bearer <token>`) e remove o token da URL. O cookie é HttpOnly, vale 7 dias e depois disso o navegador continua logado sem o token na URL — nada dele fica no histórico. Os hooks continuam usando o Bearer normalmente. O `?token=` continua funcionando por compatibilidade, mas evite compartilhar ou favoritar a URL com o token.

### Ligando cada IA

No ambiente onde o CLI roda:

```bash
export OFFICE_URL=http://SEU_SERVIDOR:8787
export OFFICE_TOKEN=SEU_TOKEN
```

Depois copie o exemplo pronto de [`hooks/examples/`](hooks/examples/) para a config de cada CLI:

| IA | Destino |
|---|---|
| Claude Code | `~/.claude/settings.json` |
| Gemini CLI | `~/.gemini/settings.json` |
| Codex | `~/.codex/hooks.json` (aprove em `/hooks` depois) |
| Cursor | `.cursor/hooks.json` na raiz do projeto |
| Qwen Code | `~/.qwen/settings.json` |
| Copilot CLI | `~/.copilot/hooks/pixel-office.json` |
| Crush | `~/.config/crush/crush.json` (exemplo: [`hooks/examples/crush.json`](hooks/examples/crush.json)) |
| OpenCode | copie [`hooks/examples/opencode.pixel-office.js`](hooks/examples/opencode.pixel-office.js) para `~/.config/opencode/plugins/pixel-office.js` |
| Aider (parcial) | `notifications_command: "node hooks/hook.js aider Notification"` no `~/.aider.conf.yml` |

### Sem PC (só celular)

Os CLIs rodam no **GitHub Codespaces** (grátis, no navegador) ou em **Cursor Cloud Agents** (que executam os hooks do próprio repo). O servidor fica num free tier qualquer (Oracle Cloud, Render, Fly). O escritório abre no Safari do iPhone.

## Estrutura

```
server/index.js        servidor HTTP + SSE + estado dos agentes
bin/init.js            instalador: configura os hooks das IAs sozinho (npx github:mv1rcus/pixel-office)
docs/                  página web (também é o site do GitHub Pages)
docs/office.js         desenho do escritório e dos personagens (puro, testável)
docs/ui.js             popover, placar, avisos, sons, dia/noite, temas, estilos, pets, modo TV, editor de visual
docs/app.js            ligação navegador: SSE -> canvas
docs/index.html        página mobile-first (instalável como app/PWA)
docs/demo/             demo estática com agentes simulados (a fonte do GIF acima)
docs/assets/           GIF, imagem do README e ícones do app
hooks/hook.js          hook universal: node hook.js <provider> <evento>
hooks/examples/        configs prontas para cada CLI (inclui plugin do OpenCode) + exemplos de balão (say)
rooms.json.example     exemplo de configuração de salas
test/render.js         renderiza o escritório headless (npm run render-test)
test/gif.js            gera o GIF animado do README (node test/gif.js)
```

## Avisos no celular (só o que importa)

Botão 🔔 na página: escolha quando ser avisado — **aprovação pendente** 🖐, **tarefa pronta** ✅, **erro** ⚠️ ou **agente travado** 🧊 (10min sem sair de um status de trabalho). Nunca um aviso por passo do agente. O escritório **toca um som**, **pisca o título da aba** e manda **notificação do sistema** quando o navegador permite. Limite real no iPhone: notificação de sistema web só funciona se você **adicionar o app à tela de início** (Safari → compartilhar → adicionar à tela de início) e permitir notificações; com a página aberta em qualquer navegador, o som e o título piscando já funcionam. Com o app completamente fechado não existe push sem servidor APNs (fora do escopo gratuito).

## Formato do evento

POST `/api/events` com `Authorization: Bearer TOKEN`:

```json
{ "provider": "nome-da-ia", "sessionId": "id", "kind": "toolStart", "tool": "Write", "category": "write", "room": "codigo", "file": "src/auth.js" }
```

`kind`: `sessionStart` · `toolStart` · `toolEnd` · `turnEnd` · `permissionRequest` · `sessionEnd` · `subagentStart` · `subagentEnd` · `progress` · `error` · `say`
`category`: `read` (lendo) · `run` (rodando comando) · `write` (digitando)
`message`: texto do balão (só no `say`, até 120 caracteres)
`file`: arquivo alvo da ferramenta (opcional; aparece no toque do boneco)

## Roadmap

- [x] salas configuráveis (editor na página + rooms.json)
- [x] sala de jogos com agentes ociosos indo se divertir
- [x] catálogo de objetos pra decorar (19 itens) com modo edição touch
- [x] balões de fala (evento `say`, com palavras reais no Claude e no Codex)
- [x] demo estática pro GitHub Pages
- [x] personalizar personagens pela página (cabelo, roupa, boné...)
- [x] tocar no boneco pra ver ferramenta/arquivo/tempo atual
- [x] placar do dia (trabalho x diversão por agente)
- [x] aviso de aprovação no celular (som + título + notificação)
- [x] ciclo dia/noite com luzes e neon
- [x] temas sazonais automáticos (Natal, Ano Novo, Carnaval, Páscoa, Junina, Halloween)
- [x] modo TV (tela cheia)
- [x] instalador que configura os hooks sozinho (`npx github:mv1rcus/pixel-office`)
- [x] temas prontos de escritório (startup, hacker neon, cafeteria, espaço)
- [x] pets passeando e dormindo pelo escritório
- [x] eventos divertidos (pizza de surpresa, confete de tarefa pronta)
- [x] sons opcionais (teclado, sinuca, sininho) com botão liga/desliga
- [x] botão compartilhar (imagem/vídeo curto do escritório)
- [x] galeria da comunidade (exportar/importar layout JSON, pasta gallery/)
- [x] mais IAs de código (só as com hook real: Qwen Code, Copilot CLI, Crush e OpenCode; Aider tem só "esperando você"; Goose ficou de fora por não ter hook real)
- [x] estatísticas do dia completas (trabalho x diversão x parado + tarefas concluídas)
- [x] histórico de sessões salvo no servidor (o que rolou nos dias anteriores)
- [x] avisos espertos no celular (aprovação, tarefa pronta, erro, travado — você escolhe)
- [x] modo econômico de bateria (animação a ~12fps)
- [x] instalação num comando só (`npx github:mv1rcus/pixel-office start`) + guia do zero no README
- [x] criar agente pela página (botão ➕, desligado por padrão: `OFFICE_ALLOW_LAUNCH=1`)
- [x] deploy: Dockerfile + Render (1 clique) + Fly.io + Codespaces (Cloudflare não roda servidor Node, ficou de fora)
- [x] 10 estilos de escritório (praia, floresta zen, cyberpunk, biblioteca, fundo do mar, velho oeste)

## English summary

A pixel-art office where your AI CLI agents (Claude Code, Gemini CLI, Codex, Cursor, Qwen Code, Copilot CLI, Crush, OpenCode) become animated characters, live in the browser (works on phones). One-command install (`npx github:mv1rcus/pixel-office start`), per-agent daily stats, server-side session history, smart phone alerts (approval / done / error / stuck) and a battery-saver mode. Hooks report what each agent is doing; idle agents get up and go play in the games room (pool, foosball, arcade, TV); speech bubbles come from real agent output (Claude transcript hook, Codex notify) or the `say` API. Zero dependencies, Node 18+, all art procedural (MIT). Try the [live demo](https://mv1rcus.github.io/pixel-office/demo/) — no setup needed. Docs above are in Portuguese; each CLI hook example in [`hooks/examples/`](hooks/examples/) is self-explanatory.

## Licença e créditos

[MIT](LICENSE). Ideia inspirada pelo [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) de Pablo De Lucca (MIT) — este projeto não copia código nem assets: toda a arte é desenhada por código.
