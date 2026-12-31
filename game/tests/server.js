/* server/worker.js in plain Node, with made-up lines, a made-up disk and the clock of the test. For server.test.js and chaos.test.js */
const { registerHooks } = require('node:module');
registerHooks({
  resolve: (what, from, next) =>
    what === 'cloudflare:workers'
      ? {
          url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }',
          shortCircuit: true,
        }
      : next(what, from),
});
globalThis.WebSocketRequestResponsePair = class {};
crypto.subtle.timingSafeEqual = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

const breath = () => new Promise((r) => setImmediate(r));
/* lines: the server's ends of all lines. wrote(d): told whenever the state is written down */
const cloud = async (lines, wrote) => {
  const { Party } = await import('../server/worker.js');
  let kept;
  const ctx = {
    getWebSockets: () => lines.filter((x) => x.readyState < 3),
    setWebSocketAutoResponse() {},
    getWebSocketAutoResponseTimestamp: (x) => x.pinged || null,
    blockConcurrencyWhile: (f) => f(),
    storage: {
      get: async () => kept && structuredClone(kept),
      put: async (_, d) => {
        kept = structuredClone(d);
        if (wrote) wrote(d);
      },
      deleteAll: async () => (kept = undefined),
    },
  };
  /* a new one knows only what was written, as after Cloudflare stopped it */
  return async () => {
    const p = new Party(ctx, { HOST_KEY: 'key' });
    await breath();
    return p;
  };
};
/* what the server needs of its end of a line */
const end = (more) => {
  const x = {
    readyState: 1,
    serializeAttachment: (a) => (x.a = structuredClone(a)),
    deserializeAttachment: () => x.a && structuredClone(x.a),
    ...more,
  };
  return x;
};
module.exports = { cloud, end, breath };
