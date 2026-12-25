// Zone Room — instanced PvE zones (balang, kabut, rakta, suriyakan, abo)
// STUB: extends sanctuary logic. Mobs, combat, loot come later.

import { Client } from '@colyseus/core';
import type { ZoneId } from '@gunaw/shared';
import { SanctuaryRoom } from './SanctuaryRoom.js';

export class ZoneRoom extends SanctuaryRoom {
  onCreate(options: { zoneId?: ZoneId }) {
    super.onCreate(options);
    console.log(`ZoneRoom created for zone: ${options.zoneId}`);
    this.setMetadata({ zone: options.zoneId, isInstance: true });
  }

  onJoin(client: Client, options: { name: string; classId: string }) {
    console.log(`${client.sessionId} joined zone`);
    return super.onJoin(client, { ...options });
  }

  protected update(deltaTime: number) {
    super.update(deltaTime);
    // STUB: mob spawning, combat resolution, boss mechanics come later.
  }
}
