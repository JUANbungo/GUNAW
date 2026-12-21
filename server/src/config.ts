// Server configuration

export const SERVER_CONFIG = {
  port: parseInt(process.env.PORT ?? '2567', 10),
  tickRate: 20, // 20 Hz server authority
  postgresUrl: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/gunaw',
} as const;

export const ROOM_NAMES = {
  sanctuary: 'sanctuary',
  zone: 'zone',
  boss: 'boss',
} as const;
