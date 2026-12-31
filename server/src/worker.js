// Solo VPN — Cloudflare Worker entry point.
//
// All logic lives in handler.js (with its dependencies injected) so it
// can be unit-tested under Node. This file only wires in the Workers
// runtime pieces: outbound TCP via cloudflare:sockets and the global
// WebSocketPair used for upgrades.

import { connect } from 'cloudflare:sockets';
import { createHandler } from './handler.js';

const handler = createHandler({ connect });

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
};
