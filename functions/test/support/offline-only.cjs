'use strict';

// Loaded before every offline test process. Accidental SDK/network use is a
// hard test failure, not a request to a local or remote Firebase service.
function forbiddenNetwork() {
  throw new Error('Network access is forbidden in offline scheduling tests');
}
require('node:net').Socket.prototype.connect = forbiddenNetwork;
require('node:tls').connect = forbiddenNetwork;
globalThis.fetch = forbiddenNetwork;
