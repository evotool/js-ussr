'use strict';

const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

const ROOT_DIR = resolve(__dirname, '..');
const PACKAGES = ['core', 'cli'];
const DROPPED_FIELDS = ['private', 'scripts', 'devDependencies', 'workspaces'];

// Each package is published from its own dist/ directory, so paths in the published
// manifest lose the dist/ prefix the workspace manifest needs.
function stripDistPrefix(value) {
  if (typeof value === 'string') {
    return value.replace(/^(\.\/)?dist\//, '');
  }

  return Object.entries(value).reduce((stripped, [key, path]) => {
    stripped[key] = stripDistPrefix(path);

    return stripped;
  }, {});
}

for (const name of PACKAGES) {
  const packageDir = resolve(ROOT_DIR, name);
  const distDir = resolve(packageDir, 'dist');
  const packageJson = JSON.parse(readFileSync(resolve(packageDir, 'package.json')).toString());

  for (const field of DROPPED_FIELDS) {
    delete packageJson[field];
  }

  for (const field of ['main', 'types', 'bin']) {
    if (packageJson[field] !== undefined) {
      packageJson[field] = stripDistPrefix(packageJson[field]);
    }
  }

  mkdirSync(distDir, { recursive: true });
  writeFileSync(resolve(distDir, 'package.json'), `${JSON.stringify(packageJson, null, '\t')}\n`);
}
