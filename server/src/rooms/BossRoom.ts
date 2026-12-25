// Boss Room — scheduled world boss encounters
// STUB: boss spawn logic. Boss AI, phases, rewards come later.

import { Client } from '@colyseus/core';
import type { BossId, ZoneId } from '@gunaw/shared';
import { ZoneRoom } from './ZoneRoom.js';

export class BossRoom extends ZoneRoom {
  private bossId: BossId = 'maranasura';
  private bossActive = false;

  onCreate(options: { bossId: BossId; zoneId?: ZoneId }) {
    super.onCreate({ zoneId: 'zone_abo' });
    this.bossId = options.bossId;
    this.bossActive = true;
    console.log(`BossRoom created: ${this.bossId}`);
    this.setMetadata({ boss: this.bossId, active: this.bossActive });
  }

  onJoin(client: Client, options: { name: string; classId: string }) {
    if (!this.bossActive) {
      throw new Error('Boss not active'); // Reject the join
    }
    super.onJoin(client, options);
    // STUB: announce the boss to each arrival (nobody is connected yet in onCreate)
    client.send('boss_spawned', { bossId: this.bossId });
  }

  protected update(deltaTime: number) {
    super.update(deltaTime);
    // STUB: boss AI state machine, attack patterns, phase transitions come later.
  }
}
