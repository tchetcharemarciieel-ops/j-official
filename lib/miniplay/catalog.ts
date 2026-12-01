/** Jeux de MiniPlay Arcade (identifiants utilisés par le jeu et par le classement). */
export const GAME_IDS = ["airhockey", "pong", "pinball", "bricks", "shooter", "runner", "basket"] as const;
export type GameId = (typeof GAME_IDS)[number];
