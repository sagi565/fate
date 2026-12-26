// The game's public name. To rename the game, edit brand.json and nothing else: put the new name in
// `name` and move the old one to `formerNames`, so the desktop app carries existing saves over
// (desktop/src/carryover.ts). The logo, window, EXE and installer names and texts all read it.
// The repo, the packages, the fate:// scheme and in-game terms such as Fate Points stay.
import brand from './brand.json';

export const GAME_NAME: string = brand.name;
export const GAME_TAGLINE: string = brand.tagline;
/** Names whose app data folder may still hold a player's characters, newest first. */
export const FORMER_GAME_NAMES: readonly string[] = brand.formerNames;
