/**
 * Everything that shows, sounds and steers the game, one line each. All hooks run in this order:
 * input first, then what moves, then what is drawn, then sound and interface.
 */
import type { Module } from './app';
import { createSound } from './audio/module';
import { createInterface } from './ui/module';

export const modules: Module[] = [
  // Input and first person: src/game

  // Pictures: src/render

  // Sound: src/audio
  createSound(),

  // Interface: src/ui
  createInterface(),
];
