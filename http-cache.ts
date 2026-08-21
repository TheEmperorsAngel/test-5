/**
 * Cabeçalhos de cache das rotas de API.
 *
 * O navegador nunca guarda estas respostas (`no-store`): o frescor é decidido
 * no servidor e vai declarado dentro do próprio payload (`retrievedAt`,
 * `provenance`, `freshness`). Já a borda do provedor pode guardar por alguns
 * segundos — isso protege as APIs públicas de terceiros quando o app roda em
 * funções serverless (Netlify/Vercel), onde o cache em memória do processo se
 * perde a cada invocação fria.
 *
 * Isso não maquia o frescor: o payload continua carimbado com o horário real
 * da coleta, então um dado servido da borda aparece na interface com a idade
 * que realmente tem.
 */
export function apiCacheHeaders(seconds: number): Record<string, string> {
  const swr = Math.max(seconds * 4, 60);
  return {
    "Cache-Control": "no-store",
    // Netlify (Next.js Runtime v5) e outras CDNs compatíveis
    "Netlify-CDN-Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${swr}`,
    // Vercel e CDNs que respeitam o cabeçalho padrão de cache compartilhado
    "CDN-Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${swr}`,
  };
}

/** Erros nunca são guardados na borda. */
export const NO_CACHE: Record<string, string> = { "Cache-Control": "no-store" };
