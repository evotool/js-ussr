import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { newProject } from './new-project.function';
import {
  PROJECT_FILES,
  PROJECT_NAME_PLACEHOLDER,
  USSR_VERSION_PLACEHOLDER,
} from './project.templates';

describe(
  'newProject',
  () => {
    let root: string;

    beforeEach(
      () => {
        root = mkdtempSync(join(tmpdir(), 'ussr-new-'));
        jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
      },
    );

    afterEach(
      () => {
        jest.restoreAllMocks();

        rmSync(
          root,
          {
            recursive: true,
            force: true,
          },
        );
      },
    );

    function readProjectFile(target: string, path: string): string {
      return readFileSync(join(target, path), 'utf8');
    }

    it(
      'creates every project file',
      () => {
        const target = join(root, 'demo-app');

        newProject(target, {});

        for (const file of PROJECT_FILES) {
          expect(existsSync(join(target, file.path))).toBe(true);
        }
      },
    );

    it(
      'replaces every placeholder',
      () => {
        const target = join(root, 'demo-app');

        newProject(target, {});

        for (const file of PROJECT_FILES) {
          const content = readProjectFile(target, file.path);

          expect(content).not.toContain(PROJECT_NAME_PLACEHOLDER);
          expect(content).not.toContain(USSR_VERSION_PLACEHOLDER);
        }
      },
    );

    it(
      'uses the directory name as a package name',
      () => {
        const target = join(root, 'Demo App');

        newProject(target, {});

        const packageJson = JSON.parse(readProjectFile(target, 'package.json')) as {
          name: string;
          dependencies: {
            [name: string]: string;
          };
          devDependencies: {
            [name: string]: string;
          };
        };

        expect(packageJson.name).toBe('demo-app');
        expect(packageJson.dependencies['@evojs/ussr']).toMatch(/^(\^\d+\.\d+\.\d+|latest)$/);
        expect(packageJson.devDependencies['@evojs/ussr-cli']).toMatch(/^(\^\d+\.\d+\.\d+|latest)$/);
        expect(readProjectFile(target, '.env')).toContain('EVO_APP_NAME=demo-app');
        expect(readProjectFile(target, 'src/pages/home.page.tsx')).toContain('<title>demo-app</title>');
      },
    );

    it(
      'falls back to a default package name',
      () => {
        const target = join(root, '.__.');

        newProject(target, {});

        const packageJson = JSON.parse(readProjectFile(target, 'package.json')) as {
          name: string;
        };

        expect(packageJson.name).toBe('ussr-app');
      },
    );

    it(
      'generates into the current directory for the dot name',
      () => {
        const target = join(root, 'Dot Project');

        mkdirSync(
          target,
          {
            recursive: true,
          },
        );

        jest.spyOn(process, 'cwd').mockReturnValue(target);

        newProject('.', {});

        const packageJson = JSON.parse(readProjectFile(target, 'package.json')) as {
          name: string;
        };

        expect(packageJson.name).toBe('dot-project');
        expect(existsSync(join(target, 'src/server.tsx'))).toBe(true);
      },
    );

    it(
      'exits without writing files when the directory is not empty',
      () => {
        const target = join(root, 'busy');
        const exit = jest.spyOn(process, 'exit').mockImplementation(() => undefined as never);

        mkdirSync(
          target,
          {
            recursive: true,
          },
        );

        writeFileSync(join(target, 'keep.txt'), 'keep');

        newProject(target, {});

        expect(exit).toHaveBeenCalledWith(1);
        expect(existsSync(join(target, 'package.json'))).toBe(false);
      },
    );

    it(
      'writes into a non-empty directory with the force option',
      () => {
        const target = join(root, 'busy');
        const exit = jest.spyOn(process, 'exit').mockImplementation(() => undefined as never);

        mkdirSync(
          target,
          {
            recursive: true,
          },
        );

        writeFileSync(join(target, 'keep.txt'), 'keep');

        newProject(
          target,
          {
            force: true,
          },
        );

        expect(exit).not.toHaveBeenCalled();
        expect(existsSync(join(target, 'package.json'))).toBe(true);
        expect(readProjectFile(target, 'keep.txt')).toBe('keep');
      },
    );

    it(
      'exits when the target is not a directory',
      () => {
        const target = join(root, 'file.txt');
        const exit = jest.spyOn(process, 'exit').mockImplementation(() => undefined as never);

        writeFileSync(target, 'content');

        newProject(target, {});

        expect(exit).toHaveBeenCalledWith(1);
        expect(readFileSync(target, 'utf8')).toBe('content');
      },
    );
  },
);
