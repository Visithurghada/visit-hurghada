'use strict';

const { Server } = require('node:http');
const { createProbe, readConfig } = require('./probe.cjs');

// LiteSpeed's loader installs this hook before requiring the entry file.
// Its first listen() call binds the loader's inherited fd or Unix socket.
const { listen, realListen } = Server.prototype;
const liteSpeedManaged = globalThis.LsNode?.listenDone === false
  && typeof realListen === 'function' && listen !== realListen;

if (liteSpeedManaged) {
  createProbe(readConfig(process.env)).listen();
} else {
  const { PORT } = process.env;
  const port = Number(PORT);
  if (!/^\d{1,5}$/.test(PORT ?? '') || port < 1 || port > 65535) {
    throw new Error('A numeric PORT is required outside the LiteSpeed loader');
  }
  createProbe(readConfig(process.env)).listen(port);
}
