'use strict';

const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

const ROOT_DIR = resolve(__dirname, '..');
const PACKAGES = ['core', 'cli'];

const { version } = JSON.parse(readFileSync(resolve(ROOT_DIR, 'package.json')).toString());

if (!version) {
  console.error('Root package.json has no version');
  process.exit(1);
}

for (const name of PACKAGES) {
  const path = resolve(ROOT_DIR, name, 'package.json');
  const packageJson = JSON.parse(readFileSync(path).toString());

  if (packageJson.version === version) {
    continue;
  }

  packageJson.version = version;
  writeFileSync(path, `${JSON.stringify(packageJson, null, 2)}\n`);
  console.log(`Synced ${name}/package.json version -> ${version}`);
}
