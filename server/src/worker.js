// Solo VPN — Cloudflare Worker entry point.
//
// All logic lives in handler.js (with its dependencies injected) so it
// can be unit-tested under Node. This file only wires in the Workers
// runtime pieces: outbound TCP via cloudflare:sockets and the global
// WebSocketPair used for upgrades.
//
// Static imports only: dynamic import('cloudflare:sockets') is not the
// documented pattern and must not be used here.

import { connect } from 'cloudflare:sockets';
import { createHandler } from './handler.js';

const handler = createHandler({ connect });

export default {
  async fetch(request, env, ctx) {
    try {
      const url = new URL(request.url);
      if (url.pathname === '/healthz') {
        return new Response('solo-vpn ok\n', {
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        });
      }
      return await handler(request, env, ctx);
    } catch (error) {
      // Never surface a bare Cloudflare 1101: log the exception for
      // Workers Logs and return a plain 500 naming the failure.
      // Error messages here never contain secret values.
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
