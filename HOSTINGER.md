# Deploy na Hostinger (Node.js)

O build do **TanStack Start** gera SSR (não é um SPA estático):

```
dist/client/         -> assets do navegador (sem index.html!)
dist/server/index.js -> handler SSR (export default { fetch })
```

O `server.js` deste projeto serve os assets de `dist/client/` e delega o
resto para o handler SSR de `dist/server/index.js`.

> ℹ️ Confirmação do suporte Hostinger: **`npm run build` roda
> automaticamente após o deploy**. Você não precisa abrir o terminal.

## Passos na Hostinger

1. **hPanel → Avançado → Git**:
   - Conecte o repositório GitHub (branch `main`).
   - Ative **Auto Deploy** (assim cada `git push` republica).
2. **hPanel → Avançado → Node.js → Create application**:
   - Node version: **20.x ou superior**
   - Application root: pasta do repositório
   - **Application startup file: `server.js`**
3. Clique em **Run NPM Install**.
4. Aguarde o build automático terminar (a Hostinger executa
   `npm run build` sozinha logo após o install/deploy).
5. Clique em **Restart** no painel Node.js.

Pronto, o site fica no ar no seu domínio.

## Atualizações futuras

Com Auto Deploy ativo, basta dar `git push` (ou editar pelo Lovable, que
sincroniza com o GitHub). A Hostinger:

1. Faz `git pull`
2. Roda `npm install`
3. Roda `npm run build`
4. Reinicia o app

Se Auto Deploy estiver desligado, faça manualmente no hPanel:
**Git → Deploy** → **Node.js → Run NPM Install** → **Restart**.

## Variáveis de ambiente

hPanel → Node.js → **Environment variables**. O `server.js` já lê
`process.env.PORT` automaticamente.

## Erros comuns

- **500 "SSR entry não encontrado"**: o build não rodou ou falhou.
  Veja o log de build no painel Git da Hostinger.
- **404 em assets**: confirme que `dist/client/assets/` foi gerado.
- **Erro de import ESM**: garanta Node **20+** no painel Node.js.
- **Página em branco após deploy**: clique em **Restart** no painel
  Node.js — às vezes o processo antigo continua servindo o build velho.
