// Boss Room — scheduled world boss encounters
// STUB: boss spawn logic. Boss AI, phases, rewards come later.

import { Client } from 'colyseus';
import type { BossId } from '@gunaw/shared';
import { ZoneRoom } from './ZoneRoom';

export class BossRoom extends ZoneRoom {
  private bossId: BossId = 'maranasura';
  private bossActive = false;

  onCreate(options: { bossId: BossId }) {
    super.onCreate({ zoneId: 'zone_abo' });
    this.bossId = options.bossId;
    this.bossActive = true;
    console.log(`BossRoom created: ${this.bossId}`);
    this.setMetadata({ boss: this.bossId, active: this.bossActive });

    // STUB: announce boss arrival
    this.broadcast('boss_spawned', { bossId: this.bossId });
  }

  onJoin(client: Client, options: { name: string; classId: string }) {
    if (!this.bossActive) {
      return false; // Reject — boss not active
    }
    return super.onJoin(client, options);
  }

  private update(deltaTime: number) {
    super.update(deltaTime);
    // STUB: boss AI state machine, attack patterns, phase transitions come later.
  }
}
