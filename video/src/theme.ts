import { loadFont as loadSerif } from '@remotion/google-fonts/Literata';
import { loadFont as loadSans } from '@remotion/google-fonts/SchibstedGrotesk';

export const serif = loadSerif('normal', { weights: ['500', '600', '700'], subsets: ['latin'] }).fontFamily;
export const sans = loadSans('normal', { weights: ['400', '500', '600', '700'], subsets: ['latin'] }).fontFamily;

export const C = {
  night: '#0B110E',
  board: '#10201A',
  board2: '#163A2C',
  green: '#1E5A43',
  green2: '#2F7A5B',
  mint: '#E1EDE5',
  chalk: '#EEF3EF',
  soft: '#A9C2B4',
  paper: '#F2F3EE',
  ink: '#17201B',
  marker: '#F3DB5A',
  red: '#E0785F',
};

/** Screenshots are 2160×1350 (1440×900 at 1.5×). */
export const SHOT_W = 2160;
export const SHOT_H = 1350;
