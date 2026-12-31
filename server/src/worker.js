// Solo VPN — Cloudflare Worker entry point.
//
// All logic lives in handler.js (with its dependencies injected) so it
// can be unit-tested under Node. This file only wires in the Workers
// runtime pieces: outbound TCP via cloudflare:sockets and the global
// WebSocketPair used for upgrades.
//
// Imports are dynamic and the handler is created lazily inside the
// try/catch so that even a module-load failure surfaces as a logged
// plain 500 naming the error, never a bare Cloudflare 1101.

let handlerPromise = null;

async function loadHandler() {
  if (!handlerPromise) {
    handlerPromise = (async () => {
      const [{ connect }, { createHandler }] = await Promise.all([
        import('cloudflare:sockets'),
        import('./handler.js'),
      ]);
      return createHandler({ connect });
    })();
  }
  return handlerPromise;
}

export default {
  async fetch(request, env, ctx) {
    try {
      const handler = await loadHandler();
      return await handler(request, env, ctx);
    } catch (error) {
      handlerPromise = null;
      console.error('solo-vpn fetch error', error);
      const detail =
        error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      return new Response(`Solo VPN server error\n${detail}\n`, {
        status: 500,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }
  },
};
