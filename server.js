// Servidor Node.js + Express para Hostinger.
// O build do TanStack Start gera:
//   dist/client/assets/...  -> assets estáticos do navegador
//   dist/server/index.js    -> handler SSR (export default { fetch })
// Este server serve os assets e delega TUDO o resto para o handler SSR,
// usando Request/Response nativos do Node 18+.
//
// Startup file na Hostinger: server.js
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

const CLIENT_DIR = path.join(__dirname, "dist", "client");
const SERVER_ENTRY = path.join(__dirname, "dist", "server", "index.js");

console.log(`[server] client dir: ${CLIENT_DIR}`);
console.log(`[server] ssr entry : ${SERVER_ENTRY}`);

// 1) Assets estáticos versionados (cache forte).
app.use(
  "/assets",
  express.static(path.join(CLIENT_DIR, "assets"), {
    immutable: true,
    maxAge: "1y",
  })
);

// Outros arquivos do client (favicon, robots, imagens soltas).
app.use(
  express.static(CLIENT_DIR, {
    index: false,
    setHeaders: (res, filePath) => {
      if (/\.(js|css|png|jpg|jpeg|webp|svg|woff2?)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
    },
  })
);

// 2) Carrega o handler SSR de forma preguiçosa.
let ssrHandlerPromise;
async function getSsrHandler() {
  if (!ssrHandlerPromise) {
    if (!fs.existsSync(SERVER_ENTRY)) {
      throw new Error(
        `SSR entry não encontrado em ${SERVER_ENTRY}. Rode \`npm run build\`.`
      );
    }
    ssrHandlerPromise = import(SERVER_ENTRY).then((mod) => {
      const handler = mod.default ?? mod;
      if (!handler || typeof handler.fetch !== "function") {
        throw new Error(
          "dist/server/index.js não exporta { fetch }. Build incompatível."
        );
      }
      return handler;
    });
  }
  return ssrHandlerPromise;
}

// 3) Converte req do Express em Request padrão Web e envia para o SSR.
app.all("*", async (req, res) => {
  try {
    const handler = await getSsrHandler();

    const protocol =
      req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const url = `${protocol}://${host}${req.originalUrl}`;

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) {
        for (const v of value) headers.append(key, v);
      } else if (value != null) {
        headers.set(key, String(value));
      }
    }

    const hasBody = !["GET", "HEAD"].includes(req.method);
    const webRequest = new Request(url, {
      method: req.method,
      headers,
      body: hasBody ? req : undefined,
      duplex: hasBody ? "half" : undefined,
    });

    const webResponse = await handler.fetch(webRequest, process.env, {
      waitUntil: () => {},
      passThroughOnException: () => {},
    });

    res.status(webResponse.status);
    webResponse.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });

    if (webResponse.body) {
      const reader = webResponse.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
    }
    res.end();
  } catch (err) {
    console.error("[server] SSR error:", err);
    res.status(500).send(
      "Erro no servidor. Verifique se `npm run build` rodou com sucesso."
    );
  }
});

app.listen(PORT, () => {
  console.log(`[server] rodando em http://localhost:${PORT}`);
});
