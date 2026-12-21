// GUNAW game server entry point
// Node.js + Colyseus — 20 Hz server-authoritative

import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { createServer } from 'node:http';
import { SanctuaryRoom } from './rooms/SanctuaryRoom';
import { ZoneRoom } from './rooms/ZoneRoom';
import { BossRoom } from './rooms/BossRoom';
import { SERVER_CONFIG } from './config';

async function main() {
  const httpServer = createServer();
  const transport = new WebSocketTransport({ server: httpServer });

  const server = new Server({
    transport,
  });

  // Register room handlers
  server.define('sanctuary', SanctuaryRoom);
  server.define('zone', ZoneRoom);
  server.define('boss', BossRoom);

  // Listen
  httpServer.listen(SERVER_CONFIG.port, () => {
    console.log(`GUNAW server listening on ws://localhost:${SERVER_CONFIG.port}`);
    console.log(`Tick rate: ${SERVER_CONFIG.tickRate} Hz`);
    console.log('Rooms: sanctuary, zone, boss');
  });
}

main().catch(console.error);
