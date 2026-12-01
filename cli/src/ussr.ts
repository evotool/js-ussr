#!/usr/bin/env node

import { program } from 'commander';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { newProject } from './new-project.function';
import { runWebpack } from './run-webpack.function';

const packageJson = JSON.parse(readFileSync(join(__dirname, 'package.json'), 'utf8')) as {
  version: string;
};

program
  .option('--watch', 'Watch mode', false)
  .option('--host <string>', 'Host', '127.0.0.1')
  .option('--port <number>', 'Port', '3000')
  .option('--mode <string>', 'Env mode', process.env.NODE_ENV || 'development')
  .option('--cwd <string>', 'A directory to use instead of $PWD.', process.cwd())
  .action(
    (options) => {
      const { watch, mode = 'development', cwd } = options;

      runWebpack(watch, mode, cwd);
    },
  )
  .on(
    'error',
    (err) => {
      console.error(err);
      process.exit(1);
    },
  )
  .version(packageJson.version);

program
  .command('new <name>')
  .description('Create an empty USSR project')
  .option('--force', 'Overwrite files in a non-empty directory', false)
  .action(
    (name: string, options: {
      force: boolean;
    }) => {
      newProject(name, options);
    },
  );

program.parse(process.argv);
