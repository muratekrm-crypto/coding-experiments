/** Finds the globally installed browser driver and starts the browser with a software GPU. Nothing is ever downloaded. */
import path from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { Problem } from './args.mjs';

const FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];

export async function launch() {
  let driver;
  try { driver = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); } catch { throw new Problem('The browser driver is not installed globally (npm root -g). These tools do not install it.'); }
  return driver.chromium.launch({ args: FLAGS });
}
