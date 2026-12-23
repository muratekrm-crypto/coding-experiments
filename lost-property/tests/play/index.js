/** Lets `node --test tests/play/` run every test in this folder: this version of node takes a folder for a module. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

for (const f of fs.readdirSync(import.meta.dirname).filter(f => f.endsWith('.test.mjs')).sort()) import(pathToFileURL(path.join(import.meta.dirname, f)).href);
