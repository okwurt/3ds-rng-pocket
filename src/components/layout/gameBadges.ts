import type { Gen3Game } from '../../engine/gen3/profile3';
import type { Gen4Game } from '../../engine/gen4/profile4';

/* Saturated hardware game badges; the color itself lives in index.css
   (.gb3-*, .gb4-*, .gb5-*), shared by headers, doors, and profile lists. */

const GEN3_BADGES: Record<Gen3Game, string> = {
  ruby: 'gb3-ruby',
  sapphire: 'gb3-sapphire',
  emerald: 'gb3-emerald',
  firered: 'gb3-firered',
  leafgreen: 'gb3-leafgreen',
};

export function gameBadgeClass3(game: Gen3Game): string {
  return GEN3_BADGES[game];
}

export function gameShort3(game: Gen3Game): string {
  return game === 'ruby' ? 'R' : game === 'sapphire' ? 'S' : game === 'emerald' ? 'E'
    : game === 'firered' ? 'FR' : 'LG';
}

const GEN4_BADGES: Record<Gen4Game, string> = {
  diamond: 'gb4-diamond',
  pearl: 'gb4-pearl',
  platinum: 'gb4-platinum',
  heartgold: 'gb4-heartgold',
  soulsilver: 'gb4-soulsilver',
};

export function gameBadgeClass4(game: Gen4Game): string {
  return GEN4_BADGES[game];
}

export function gameShort4(game: Gen4Game): string {
  return game === 'diamond' ? 'D' : game === 'pearl' ? 'P' : game === 'platinum' ? 'Pt'
    : game === 'heartgold' ? 'HG' : 'SS';
}

export function gameBadgeClass5(game: 'black' | 'white'): string {
  return game === 'black' ? 'gb5-black' : 'gb5-white';
}
