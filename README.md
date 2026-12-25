# GUNAW

Browser-based dark gothic 2D MMORPG created by **Juan Bungo**.

## Story

Humanity's downfall — **"The Eclipse of Ash"**. The Four Corrupted Beast Riders (Maranasura, Suriyakan, Raktabahu, Harimau Kelam) have fallen. The safe hub is the **Sanctuary of the Last Lantern**, guided by NPC **Master Juan Bungo**.

## Tech Stack

- **Client**: TypeScript + HTML5 Canvas 2D (`imageSmoothingEnabled = false`) + Vite
- **Server**: Node.js + Colyseus (20 Hz server-authoritative)
- **Database**: PostgreSQL
- **Shared**: Types, constants, formulas, and data JSON

## Project Structure

```
├── client/          # Vite + TS + Canvas 2D game client
├── server/          # Node.js + Colyseus game server
├── shared/          # Shared types, constants, formulas, data
└── docs/artifacts/  # Design documents (01-08)
```

## Classes

| Class | Role | Projectile |
|-------|------|-----------|
| Penitente | Warrior | — |
| Ruesi | Mage | Fireball (64×48) |
| Dhanur | Archer | Arrow (80×32) |
| Bayang | Rogue | — |

All sprites are transparent **160×144 px PNGs**, 6 frames per animation (idle, walk, attack, get_hurt, death). Ground Y=136, facing LEFT by default (flipX for right).

## World

- **Hub**: `hub_lantern` (Sanctuary of the Last Lantern)
- **Zones**: `zone_balang`, `zone_kabut`, `zone_rakta`, `zone_suriyakan`, `zone_abo` (SEA-inspired)

## Progression

- Level cap: **Lv 60**
- Stats: **STR / AGI / SPI / RES**
- Job advancement: **Lv 25** & **Lv 50**
- Skill trees per class

## Equipment & Social

- 11 equipment slots (incl. 2 Artifact slots)
- Enhancement: **+1 to +12**
- Parties, guilds, atomic trading
- Scheduled world bosses

## Setup

### Prerequisites

- Node.js >= 18
- npm >= 9
- PostgreSQL (for server persistence)

### Installation

```bash
# Install all workspace dependencies
npm install
```

### Development

```bash
# Terminal 1 — Start the game server (Colyseus)
npm run dev:server
# Server runs at ws://localhost:2567

# Terminal 2 — Start the Vite client
npm run dev:client
# Client runs at http://localhost:5173/GUNAW/
```

### Build

```bash
# Build all workspaces
npm run build

# Or individually
npm run build:shared
npm run build:client
npm run build:server
```

## Asset Paths

Sprite and UI asset paths are stubbed in the client code. Replace the placeholder paths with your actual assets:

- **Character sprites**: `160x144` transparent PNGs, 6 frames per animation
- **Projectiles**: Ruesi fireball `64x48`, Dhanur arrow `80x32`
- **UI**: Warcraft-style buttons and panels

See `client/src/core/AssetLoader.ts` for the asset manifest.

## Design Documents

Design artifacts (01-08) go in [`docs/artifacts/`](docs/artifacts/).

## License

Private — Juan Bungo
