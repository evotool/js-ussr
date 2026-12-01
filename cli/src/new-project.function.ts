import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import { log } from './log.function';
import {
  PROJECT_FILES,
  PROJECT_NAME_PLACEHOLDER,
  USSR_CLI_VERSION_PLACEHOLDER,
  USSR_VERSION_PLACEHOLDER,
} from './project.templates';

const FALLBACK_PACKAGE_NAME = 'ussr-app';
const FALLBACK_USSR_VERSION = 'latest';

function checkTarget(target: string, force: boolean): string | null {
  if (!existsSync(target)) {
    return null;
  }

  if (!statSync(target).isDirectory()) {
    return `Target is not a directory: ${target}`;
  }

  if (!force && readdirSync(target).length > 0) {
    return `Directory is not empty: ${target} (use --force to write files into it)`;
  }

  return null;
}

function makePackageName(value: string): string {
  const packageName = value
    .toLowerCase()
    .replace(/[^a-z0-9._~-]+/g, '-')
    .replace(/^[-._]+/, '')
    .replace(/[-._]+$/, '');

  return packageName || FALLBACK_PACKAGE_NAME;
}

function readUssrVersion(): string {
  try {
    const packageJsonPath = join(__dirname, 'package.json');

    const { version } = JSON.parse(readFileSync(packageJsonPath, 'utf8')) as {
      version?: string;
    };

    return version ? `^${version}` : FALLBACK_USSR_VERSION;
  } catch {
    return FALLBACK_USSR_VERSION;
  }
}

function printNextSteps(target: string, name: string): void {
  const steps = ['npm install', 'npm run dev'];

  if (target !== process.cwd()) {
    steps.unshift(`cd ${name}`);
  }

  process.stdout.write(
    `\nNext steps:\n${steps.map((step) => `  ${step}\n`).join('')}\nThen open http://127.0.0.1:3000\n`,
  );
}

export function newProject(name: string, options: NewProjectOptions = {}): void {
  const target = resolve(process.cwd(), name);
  const problem = checkTarget(target, options.force === true);

  if (problem) {
    log(problem);
    process.exit(1);

    return;
  }

  const projectName = makePackageName(basename(target));
  const ussrVersion = readUssrVersion();

  log(`Creating project ${projectName} in ${target}`);

  for (const file of PROJECT_FILES) {
    const filePath = join(target, file.path);

    const content = file.content
      .replaceAll(PROJECT_NAME_PLACEHOLDER, projectName)
      .replaceAll(USSR_CLI_VERSION_PLACEHOLDER, ussrVersion)
      .replaceAll(USSR_VERSION_PLACEHOLDER, ussrVersion);

    mkdirSync(
      dirname(filePath),
      {
        recursive: true,
      },
    );

    writeFileSync(filePath, content);

    log(`Created ${file.path}`);
  }

  printNextSteps(target, name);
}

export interface NewProjectOptions {
  force?: boolean;
}
