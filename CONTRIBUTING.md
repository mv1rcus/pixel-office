# Contribuindo

Valeu pelo interesse! O projeto é propositalmente simples: **Node 18+, zero dependências**, toda a arte é **procedural** (desenhada por código em `docs/office.js`).

## Rodando local

```bash
npm start          # sobe o servidor em http://localhost:8787
npm run render-test  # renderiza o escritório headless em docs/assets/office-preview.png
node test/gif.js     # regenera o GIF do README (precisa de ffmpeg)
```

## Regras da casa

- **Nada de assets copiados**: sprites novos só entram se forem desenhados por código.
- **Zero dependências de runtime**: se precisar de uma lib, provavelmente tem jeito sem.
- Teste com `node --check` nos arquivos alterados e rode o render-test antes de mandar PR.

## Ideias bem-vindas

- Novos objetos pro catálogo (seguindo o estilo pixel 16px)
- Novas IAs (é só mapear os eventos dela no `hooks/hook.js`)
- Temas de cores, skins novas, animações

Abra uma issue pra discutir antes de mudanças grandes.
