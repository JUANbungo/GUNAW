// Sanctuary Room — safe hub (Sanctuary of the Last Lantern)
// STUB: basic room lifecycle, player join/leave, position sync.
// No combat, no NPC AI yet.

import { Room, Client } from 'colyseus';
import type { Player, ZoneId } from '@gunaw/shared';

export class SanctuaryRoom extends Room {
  // STUB: in-memory player state. PostgreSQL persistence comes later.
  private players: Map<string, Player> = new Map();

  onCreate(options: { zoneId?: ZoneId }) {
    console.log('SanctuaryRoom created', this.roomId);
    this.setMetadata({ zone: options.zoneId ?? 'hub_lantern' });

    // 20 Hz game loop
    this.setSimulationInterval((deltaTime) => this.update(deltaTime), 1000 / 20);
  }

  onJoin(client: Client, options: { name: string; classId: string }) {
    console.log(`${client.sessionId} joined Sanctuary as ${options.name}`);

    // STUB: create player entity (full stats from shared/formulas later)
    const player: Player = {
      id: client.sessionId,
      name: options.name,
      classId: options.classId as Player['classId'],
      level: 1,
      exp: 0,
      stats: { STR: 10, AGI: 10, SPI: 10, RES: 10 },
      freeStatPoints: 0,
      hp: 100,
      maxHp: 100,
      mp: 50,
      maxMp: 50,
      zoneId: 'hub_lantern',
      x: 400 + Math.random() * 200,
      y: 136,
      facing: 'left',
      equipment: {
        head: null, chest: null, legs: null, hands: null, feet: null,
        main_hand: null, off_hand: null, ring_1: null, ring_2: null,
        artifact_1: null, artifact_2: null,
      },
    };
    this.players.set(client.sessionId, player);

    // Notify all clients
    this.broadcast('player_joined', player);
    return { playerId: client.sessionId };
  }

  onLeave(client: Client, consented: boolean) {
    console.log(`${client.sessionId} left Sanctuary`);
    this.players.delete(client.sessionId);
    this.broadcast('player_left', { playerId: client.sessionId });
  }

  onMessage(client: Client, type: string, message: unknown) {
    const player = this.players.get(client.sessionId);
    if (!player) return;

    switch (type) {
      case 'move':
        // STUB: validate and apply movement
        const { x, y, facing } = message as { x: number; y: number; facing: 'left' | 'right' };
        player.x = x;
        player.y = y;
        player.facing = facing;
        this.broadcast('player_moved', { playerId: client.sessionId, x, y, facing }, {
          except: client.sessionId,
        });
        break;

      case 'chat':
        this.broadcast('chat', {
          playerId: client.sessionId,
          name: player.name,
          text: (message as { text: string }).text,
        });
        break;
    }
  }

  private update(deltaTime: number) {
    // STUB: server tick — combat, NPC AI, boss spawns come later.
    // Broadcast player positions at 20 Hz.
    if (this.players.size > 0) {
      const positions = Array.from(this.players.values()).map((p) => ({
        playerId: p.id,
        x: p.x,
        y: p.y,
        facing: p.facing,
      }));
      this.broadcast('tick', positions);
    }
  }

  onDispose() {
    console.log('SanctuaryRoom disposed');
  }
}
