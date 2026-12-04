import { cpSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(import.meta.resolve('web-mrz-reader'));
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
cpSync(resolve(dirname(entry), '../public'), resolve(root, 'public'), { recursive: true });
