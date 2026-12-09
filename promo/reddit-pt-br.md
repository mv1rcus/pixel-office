# Divulgação — Reddit (pt-BR)

> RASCUNHO — aguardando aprovação do Marcus antes de postar. Não publicar sem ele aprovar.

Sugestão de comunidades: r/brdev, r/programacao.

> Mídia / media: ../docs/assets/office.gif (hero) and ../docs/assets/styles.gif (10 styles).

## Título

Fiz um escritório em pixel art onde meus agentes de IA (Claude, Gemini, Codex, Cursor) trabalham como bonequinhos animados

## Corpo

Sempre quis ver o que meus agentes estavam fazendo sem ficar olhando log, então fiz o **pixel office**: um escritório em pixel art onde cada agente senta numa mesa e mostra o que está fazendo de verdade.

- **digita** quando está escrevendo código, **lê** quando está pesquisando
- levanta um **!** quando precisa da minha aprovação e um **✓** quando termina
- quando fica ocioso, levanta e vai jogar sinuca na **sala de jogos**
- tem 10 estilos de escritório (praia, cyberpunk, biblioteca, velho oeste...), placar do dia, temas sazonais, dia/noite, pet e modo TV
- dá pra lançar um agente pela própria página e fazer deploy em 1 clique (Render/Fly/Docker) pra abrir no celular

Funciona com Claude Code, Gemini CLI, Codex, Cursor, Qwen Code, Copilot CLI, Crush e OpenCode ao mesmo tempo — cada IA só precisa de um hook na configuração dela (o repo já traz o trecho pronto pra cada uma). O servidor é Node 18+ com **zero dependências** e a arte é 100% procedural (nada copiado). Licença MIT.

Dá pra ver funcionando sem configurar nada, até no celular:

👉 Demo: https://mv1rcus.github.io/pixel-office/demo/
👉 Repo: https://github.com/mv1rcus/pixel-office

Aceito feedback, issues e PRs.
