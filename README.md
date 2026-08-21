# Riviera Coast Watch

Central de monitoramento costeiro ao vivo para a **Riviera de São Lourenço, Bertioga — SP**.

Reúne tempo, mar, avisos oficiais (Marinha do Brasil/CHM, INMET, Defesa Civil), radar,
notícias e eventos da região em um único painel, com um princípio inegociável:

> **Nenhum dado é inventado.** Todo valor exibido carrega classe (`observado`,
> `previsão`, `aviso oficial`, `derivado de modelo`, `calculado pelo app`), fonte,
> horário de atualização e indicador de frescor. Quando uma fonte falha, o app mostra
> o último valor bom marcado como desatualizado ou "Dados temporariamente indisponíveis" —
> nunca um número sintético no lugar.

---

## 1. O que foi construído

| Área | Entrega |
|---|---|
| **Status costeiro** | 🟢 Normal / 🟡 Atenção / 🟠 Risco elevado / 🔴 Condições severas, calculado de forma transparente. Avisos oficiais sempre sobrepõem indicadores calculados. Se nenhuma fonte responde, o status vira **"Status indisponível"** em vez de verde. |
| **Condições atuais** | Cartões de tempo, vento (com rosa dos ventos animada), chuva e mar, cada um com procedência e frescor próprios. |
| **Mapa interativo** | MapLibre GL com 3 bases (carta CARTO, OSM, satélite Esri), camadas escalares (temperatura, precipitação, nuvens, pressão, rajadas, onda, ondulação, TSM), fluxo animado de **vento** e de **corrente oceânica**, polígonos de alerta clicáveis e **mosaico de radar animado** (RainViewer). |
| **Níveis atmosféricos** | Superfície 10 m, 850 hPa, 700 hPa e 500 hPa — apenas porque o Open-Meteo entrega esses níveis de fato; nada é simulado. |
| **Linha do tempo** | NOW → +72 h com presets e play/pause; move mapa, vento, chuva, onda e corrente juntos. |
| **Previsão** | 24 h horária (gráfico), 7 dias, tendência estendida até 16 dias com aviso de queda de confiança. |
| **Indicadores calculados** | Chance de Dia Aberto, Beach Day Score, Condições do Mar, Risco de Tempestade (com janela e perigo principal), Risco de Vento, Risco de Onda, Estimativa de Chegada de Chuva, Confiança da Previsão. Cada um abre os fatores e pesos usados. |
| **Comparação de modelos** | ECMWF / GFS / ICON lado a lado, com indicador de convergência ALTA/MÉDIA/BAIXA. |
| **Contexto histórico** | Hoje × ontem × semana passada × média climatológica do mês (Open-Meteo Archive). |
| **Avisos oficiais** | Marinha/CHM (mau tempo, ressaca, mar grosso, Meteoromarinha), INMET (polígono + municípios), Defesa Civil estadual e municipal — **com filtro geográfico**: só entra como local o que realmente alcança Bertioga. |
| **Notícias e eventos** | Agregação por RSS/WP-JSON priorizando fontes oficiais, com categoria e relevância geográfica. |
| **Sol e lua** | Nascer, pôr, meio-dia solar, duração do dia, fase e iluminação da lua (SunCalc, cálculo local). |
| **Meus alertas** | Regras de watchlist persistidas no navegador e avaliadas a cada atualização; arquitetura pronta para Web Push. |
| **Painel de status das APIs** | Última requisição bem-sucedida, tempo de resposta, último erro, por provedor. |
| **Centro de comando** | `/comando` — mapa grande à esquerda, instrumentos à direita, linha do tempo embaixo. Para uma TV/monitor em casa ou no escritório. |
| **Fontes de dados** | `/fontes` — o que é cada fonte, o que é usado dela, cadência e **limitações**. |
| **PWA** | Manifest, ícones, service worker (shell em cache; `/api/*` **sempre** na rede), instalável no iPhone/Android. |
| **Acessibilidade** | HTML semântico, skip-link, ARIA, foco visível e risco comunicado por **símbolo + texto**, não apenas por cor. |

## 2. Estrutura do projeto

```
src/
  app/
    layout.tsx              shell, metadata, PWA, tema
    page.tsx                painel principal
    comando/page.tsx        centro de comando (desktop)
    fontes/page.tsx         transparência de fontes
    api/
      overview/route.ts     agregado principal (o painel consome só este)
      forecast|grid|alerts|bulletin|models|history|news|events|radar|status
  components/
    shell.tsx               header, nav, drawer de configurações, footer
    dashboard.tsx           composição do painel (variantes padrão e comando)
    status-header.tsx  conditions.tsx  indicators.tsx  forecast.tsx
    alerts.tsx  timeline.tsx  compass-rose.tsx  sun-moon.tsx
    news-events.tsx  panels.tsx  extras.tsx  sources-page.tsx  ui.tsx
    map/coast-map.tsx       MapLibre + canvas de partículas e campo escalar
    map/field.ts            amostragem bilinear, escalas de cor, partículas
  lib/
    types.ts                modelo normalizado (nenhuma UI fala com API externa)
    config.ts               área monitorada, setores METAREA V, TTLs, feeds
    fetcher.ts              allowlist de hosts, timeout, retry, telemetria
    cache.ts                TTL + dedupe + fallback "último valor bom"
    freshness.ts            fresh / aging / stale / unavailable
    geo.ts  gazetteer.ts    geocodificação, linha de costa, ponto-em-polígono
    sanitize.ts             limpeza de HTML de terceiros
    browser-stores.ts       relógio, tema e preferências via useSyncExternalStore
    i18n.tsx  format.ts  units.ts  sun-moon.ts
    providers/              um adaptador por fonte, todos independentes
    indicators/             cada métrica calculada, com fatores e método
    services/overview.ts    orquestração com Promise.allSettled
scripts/check-sources.mjs   diagnóstico das fontes externas
```

## 3. Fontes externas

| Fonte | Uso | Chave |
|---|---|---|
| Open-Meteo Forecast | tempo horário/diário, campos em grade, níveis de pressão | não |
| Open-Meteo Marine | onda, ondulação, TSM, corrente, nível do mar | não |
| Open-Meteo Archive | contexto histórico e climatologia | não |
| Open-Meteo Geocoding | resolução das coordenadas em runtime | não |
| INMET `apiprevmet3` | avisos meteorológicos oficiais (polígono + municípios) | não |
| Marinha do Brasil / CHM | Avisos de Mau Tempo e Meteoromarinha | não (HTML) |
| Defesa Civil SP / Prefeitura de Bertioga | comunicados oficiais | não (RSS/WP) |
| CPTEC / INPE | previsão brasileira de referência | não (XML) |
| RainViewer | mosaico de radar animado | não |
| OpenStreetMap · CARTO · Esri | bases cartográficas | não |
| G1 Santos, Agência Marinha | notícias regionais | não |

**O app roda com zero segredos.** Nenhuma requisição a terceiros parte do navegador: tudo
passa por rotas de servidor com allowlist de hosts (`src/lib/fetcher.ts`), o que também
elimina SSRF por entrada de usuário.

## 4. O que está realmente ao vivo

**Live e estável** (APIs JSON públicas, contrato documentado):
Open-Meteo (tempo, marinho, grade, arquivo, geocodificação, comparação de modelos),
INMET avisos ativos, RainViewer, bases de mapa.

**Live, porém frágil por natureza** — dependem do HTML/feed de sites públicos que podem
mudar de layout sem aviso: Marinha/CHM, CPTEC XML (serviço legado), feeds da Prefeitura
de Bertioga e da Defesa Civil SP, agenda de eventos. Cada um é um adaptador isolado: se
quebrar, o cartão correspondente mostra indisponibilidade e o link oficial — o resto do
painel continua de pé.

> ⚠️ **Verifique antes de confiar.** O ambiente onde este projeto foi montado tem saída de
> rede bloqueada, então **os adaptadores não puderam ser exercitados contra os endpoints
> reais**. A primeira coisa a rodar na sua máquina é:
>
> ```bash
> npm run check:sources
> ```
>
> Ele bate em todas as fontes e imprime OK/FALHA com tempo de resposta. As que falharem
> são exatamente as que precisam de ajuste de URL/seletor no adaptador correspondente
> em `src/lib/providers/`.

**Derivado de modelo, com ressalva explícita na interface:**
corrente oceânica, nível do mar/maré e TSM vêm de modelo global de baixa resolução junto
à costa — o app declara isso ao lado do dado e **não** os apresenta como grandeza náutica.

**Ainda não implementado (não há API aberta hoje):**
tábua de marés oficial da Marinha (publicada em PDF/HTML), balneabilidade da CETESB
(boletim semanal em PDF), notificações push (a UI e o motor de regras já existem; falta
apenas plugar VAPID). Nada disso é preenchido com estimativa — a ausência é declarada.

## 5. Rodando localmente

Requer Node.js 20+.

```bash
npm install
cp .env.example .env.local     # opcional: o app roda sem nenhuma variável
npm run dev                    # http://localhost:3000
```

Verificação completa antes de subir:

```bash
npm run check                  # typecheck + lint + build de produção
npm run check:sources          # diagnóstico das fontes externas
```

Estado atual: `tsc --noEmit` limpo, `eslint` limpo (incluindo as regras novas de
`react-hooks` do Next 16) e `next build` gerando 14 rotas sem erro.

## 6. Deploy

**Vercel** (caminho mais curto):

```bash
npx vercel            # preview
npx vercel --prod     # produção
```

Não há variáveis obrigatórias. Todas as rotas de API são `force-dynamic`, então o build
não depende de rede.

**Netlify** (o app é SSR, então o runtime oficial do Next.js é obrigatório):

O repositório já traz `netlify.toml` configurado e `@netlify/plugin-nextjs` como
devDependency. Duas formas de subir:

*a) Conectando um repositório Git — recomendado.* No Netlify: **Add new site →
Import an existing project**, escolha o repositório e confirme. O `netlify.toml` já
define comando (`npm run build`), diretório publicado (`.next`), Node 22 e o plugin.
Nenhuma variável de ambiente é obrigatória.

*b) Pelo CLI, sem Git:*

```bash
npx netlify-cli login
npx netlify-cli sites:create --name riviera-coast-watch   # só na primeira vez
npx netlify-cli deploy --build            # preview
npx netlify-cli deploy --build --prod     # produção
```

O `--build` é essencial: ele roda o pipeline do Netlify localmente e empacota as
rotas de API na função `___netlify-server-handler` antes do upload.

> **Arrastar pasta na interface do Netlify não funciona aqui.** O drag-and-drop
> publica apenas arquivos estáticos, e este site precisa de servidor para
> `/api/overview`, `/api/grid`, `/api/alerts` etc. Sem isso, o painel abriria e
> ficaria eternamente em "Carregando dados ao vivo".

**VPS com Ubuntu:**

```bash
npm ci && npm run build
npm run start -- -p 3000        # atrás de Nginx/Caddy com TLS
```

Recomendado no proxy reverso: `Strict-Transport-Security` e uma CSP restritiva liberando
`basemaps.cartocdn.com`, `tile.openstreetmap.org`, `server.arcgisonline.com` e
`tilecache.rainviewer.com` em `img-src`. Os demais cabeçalhos de segurança já vêm de
`next.config.ts` (e, no Netlify, também do `netlify.toml`).

**Cuidado com escala:** o cache é em memória do processo. Em serverless (Netlify/Vercel)
cada instância fria refaz as chamadas às APIs públicas. Para reduzir isso sem mudar nada,
as rotas de API mandam `Netlify-CDN-Cache-Control` / `CDN-Cache-Control` com `s-maxage`
proporcional à cadência real de cada fonte (avisos 2 min, notícias 15 min, histórico 1 h),
mantendo `no-store` para o navegador. Isso não maquia frescor: o horário real da coleta
vai carimbado dentro do payload, então um dado servido da borda aparece na interface com a
idade que de fato tem. Se o site ficar movimentado, troque `src/lib/cache.ts` por
Redis/Upstash ou Netlify Blobs — a interface é uma função só.

## 7. Próximas melhorias recomendadas

1. **Rodar `check:sources` e corrigir os adaptadores que falharem** — prioridade um.
2. **Maré oficial**: parser da Tábua de Marés do CHM (estação Bertioga/Santos) para
   substituir o `sea_level_height_msl` do modelo por dado harmônico oficial.
3. **Balneabilidade CETESB**: ingestão do boletim semanal para a praia de São Lourenço —
   hoje o app se recusa a inferir qualidade da água a partir do tempo, e deve continuar assim.
4. **Cache compartilhado (Redis)** + revalidação em background.
5. **Web Push**: VAPID + `PushSubscription` persistida; o motor de regras já entrega os
   eventos disparados.
6. **Testes de contrato** com fixtures gravadas de cada provedor, para detectar mudança de
   layout do CHM/CPTEC antes do usuário.
7. **Observabilidade**: exportar o `source-status` para um endpoint de métricas.
8. **Novas localidades** (Guarujá, Maresias, Ilhabela, Ubatuba, Santos): a configuração já
   está isolada em `src/lib/config.ts`; basta parametrizar `resolveLocation()` por slug.

## 8. Aviso

Projeto independente, **não é serviço oficial**. Dados de previsão têm caráter informativo
e modelos numéricos marinhos podem ter precisão reduzida junto à costa. Para navegação e
decisões de emergência, consulte os avisos oficiais da **Marinha do Brasil**, da
**Defesa Civil** (199) e do **Corpo de Bombeiros** (193).
