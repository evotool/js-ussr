export const PROJECT_NAME_PLACEHOLDER = '__PROJECT_NAME__';
export const USSR_VERSION_PLACEHOLDER = '__USSR_VERSION__';
export const USSR_CLI_VERSION_PLACEHOLDER = '__USSR_CLI_VERSION__';

export const PACKAGE_JSON_TEMPLATE = `{
  "name": "__PROJECT_NAME__",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "ussr --watch",
    "build": "ussr --mode production",
    "start": "node dist/main.js",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@evojs/ussr": "__USSR_VERSION__",
    "inversify": "^8.2.3",
    "mobx": "^7.0.3",
    "mobx-react": "^10.0.2",
    "preact": "^10.29.8"
  },
  "devDependencies": {
    "@evojs/ussr-cli": "__USSR_CLI_VERSION__",
    "@types/node": "^24.13.3",
    "typescript": "~6.0.3"
  },
  "engines": {
    "node": ">=22.12.0"
  },
  "browserslist": [
    "defaults and fully supports es6-module"
  ]
}
`;

export const TSCONFIG_TEMPLATE = `{
  "compilerOptions": {
    "emitDecoratorMetadata": true,
    "esModuleInterop": true,
    "experimentalDecorators": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "jsxImportSource": "preact",
    "lib": ["dom", "esnext"],
    "module": "esnext",
    "moduleResolution": "bundler",
    "paths": {
      "shared/*": ["./src/shared/*"],
      "react": ["../node_modules/preact/compat/"],
      "react-dom": ["../node_modules/preact/compat/"]
    },
    "skipLibCheck": true,
    "sourceMap": true,
    "strict": true,
    "target": "esnext",
    "types": ["node"]
  },
  "include": ["src/**/*.ts", "src/**/*.tsx"],
  "exclude": ["node_modules/", "dist/"]
}
`;

export const GITIGNORE_TEMPLATE = `node_modules/
dist/
*.log
.env.*
.DS_Store
tsconfig.tsbuildinfo
`;

export const ENV_TEMPLATE = `HOST=127.0.0.1
PORT=3000
EVO_APP_NAME=__PROJECT_NAME__
`;

export const README_TEMPLATE = `# __PROJECT_NAME__

A server-side rendered [preact](https://preactjs.com) application built with
[@evojs/ussr](https://github.com/evotool/js-ussr).

Runtime code comes from \`@evojs/ussr\`, the \`ussr\` build command from the
\`@evojs/ussr-cli\` dev dependency.

## Getting started

\`\`\`bash
npm install
npm run dev
\`\`\`

Open http://127.0.0.1:3000 in a browser.

## Scripts

- \`npm run dev\` — build in watch mode and restart the server on every change.
  There is no HMR or live reload, so refresh the browser page after a rebuild.
- \`npm run build\` — production build into \`dist/\`.
- \`npm start\` — run the production server (\`node dist/main.js\`).
- \`npm run typecheck\` — type check without emitting files.

## Project layout

\`\`\`
public/                   static assets, copied to dist/public/ as is
src/browser.tsx           browser entry, hydrates the markup rendered on the server
src/env.d.ts              typings for import.meta.env, references the scss declarations
src/pages/                page components with their styles
src/providers.ts          DI providers passed to createContainer
src/routes.ts             route tree
src/server.tsx            server entry, renders html and serves dist/public/
src/services/             access to external sources, mappers for the stores
src/stores/               observable state (mobx)
src/styles/main.scss      global styles
\`\`\`

Add \`src/components/\` next to \`src/pages/\` as the application grows, or switch to feature
directories (\`src/features/<feature>/\`) when the flat layout stops being readable.

The build emits \`dist/main.js\` (server) and \`dist/public/\` (client assets:
\`app.js\`, \`vendor.js\`, \`app.css\` plus everything from \`public/\`). The server entry
serves \`dist/public/\` itself, so no extra static file server is required.

## State

Services and stores are plain classes decorated with \`@Injectable()\` and registered in
\`src/providers.ts\`. Constructor parameters are injected by type.

- \`CookieService\` (\`src/services/cookie.service.ts\`) talks to an external source — cookies,
  which are read from the \`REQUEST\` headers and written with \`Set-Cookie\` on the server, and
  read from \`document.cookie\` in the browser.
- \`CounterStore\` (\`src/stores/counter.store.ts\`) holds the state: a \`counter\` observable
  read from \`CookieService\` on creation, plus \`increment()\` and \`reset()\` actions. Because
  the value travels in a cookie, the server renders the same number the browser shows.

Components read a store with \`useInjection\` and re-render on changes when they are wrapped
in \`observer\` from \`mobx-react\` — see \`src/pages/home.page.tsx\`:

\`\`\`tsx
export const HomePage: FunctionComponent = observer(() => {
  const counter$ = useInjection(CounterStore);

  return <button onClick={() => counter$.increment()}>{counter$.counter}</button>;
});
\`\`\`

The container is created per request on the server and once in the browser, so a store is a
singleton per page render. Use \`@Injectable({ scope: InjectableScope.REQUEST })\` for state
that must not be shared between requests.

\`useRouter()\` returns the same kind of observable, so a page that reads \`router$.state\`
also has to be an \`observer\` to re-render on navigation.

## Styles

Every \`.scss\` file is compiled as a CSS module, so import the generated class names:

\`\`\`tsx
import * as $ from './home.page.scss';

<main class={$.main} />;
\`\`\`

The module declarations for \`.css\`, \`.scss\` and \`.sass\` come from the framework and are
enabled by the \`/// <reference types="@evojs/ussr/scss" />\` line in \`src/env.d.ts\`.

Tag selectors (like the ones in \`src/styles/main.scss\`) are not hashed, which makes that
file the right place for global styles. \`src/styles/main.scss\` is imported by
\`src/browser.tsx\`, which is what produces \`app.css\`.

## Browser support

The \`browserslist\` field in \`package.json\` declares the supported browsers. It is read by
autoprefixer (vendor prefixes in \`app.css\`), cssnano and the js minimizer (webpack runtime
syntax). The syntax of the application code itself is not downleveled — it is controlled by
\`compilerOptions.target\` in \`tsconfig.json\`, which defaults to \`esnext\`.

## Environment variables

\`.env\` is read by the build (\`ussr\`), and \`.env.<mode>\` overrides it when present.
Only variables prefixed with \`EVO_\` are inlined into the bundles and are available as
\`import.meta.env.EVO_APP_NAME\` — declare them in \`src/env.d.ts\`. Other variables stay in
\`process.env\` and are therefore server-only.

\`.env\` is applied to the server process started by \`npm run dev\`. It is not read by
\`npm start\`, so pass real environment variables (\`HOST\`, \`PORT\`, \`APP_VERSION\`) in
production.
`;

export const FAVICON_TEMPLATE = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="30" fill="#c1121f" />
  <text
    x="32"
    y="45"
    fill="#ffffff"
    font-family="system-ui, sans-serif"
    font-size="36"
    font-weight="700"
    text-anchor="middle"
  >U</text>
</svg>
`;

export const SERVER_TEMPLATE = `import { createContainer } from '@evojs/ussr';
import { renderForServer } from '@evojs/ussr/server';
import { createReadStream, statSync } from 'node:fs';
import { type IncomingMessage, type ServerResponse, createServer } from 'node:http';
import { join, resolve, sep } from 'node:path';

import { PROVIDERS } from './providers';
import { routes } from './routes';

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const VERSION = process.env.APP_VERSION || '0';
const PUBLIC_DIR = resolve(__dirname, 'public');

const MIME_TYPES: { [ext: string]: string } = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function parsePathname(url: string): string {
  const pathname = url.split('?')[0];

  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function sendStatic(res: ServerResponse, filePath: string): boolean {
  let size: number;

  try {
    const stats = statSync(filePath);

    if (!stats.isFile()) {
      return false;
    }

    size = stats.size;
  } catch {
    return false;
  }

  const ext = filePath.slice(filePath.lastIndexOf('.'));

  res.setHeader('content-type', MIME_TYPES[ext] || 'application/octet-stream');
  res.setHeader('content-length', size);
  createReadStream(filePath).pipe(res);

  return true;
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const filePath = join(PUBLIC_DIR, parsePathname(req.url || '/'));

  if (filePath.startsWith(PUBLIC_DIR + sep) && sendStatic(res, filePath)) {
    return;
  }

  const container = createContainer(routes, PROVIDERS, { req, res });
  const html = await renderForServer(container, { lang: 'en', version: VERSION });

  if (!html.length) {
    res.end();

    return;
  }

  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(html);
}

createServer((req, res) => {
  handle(req, res).catch((error: unknown) => {
    console.error(error);
    res.statusCode = 500;
    res.end('Internal Server Error');
  });
}).listen(PORT, HOST, () => {
  console.log(\`Server started on http://\${HOST}:\${PORT}\`);
});
`;

export const BROWSER_TEMPLATE = `import { createContainer } from '@evojs/ussr';
import { renderForBrowser } from '@evojs/ussr/browser';

import { PROVIDERS } from './providers';
import { routes } from './routes';
import './styles/main.scss';

const container = createContainer(routes, PROVIDERS);

void renderForBrowser(container).catch(console.error);
`;

export const ROUTES_TEMPLATE = `import { type Route } from '@evojs/ussr';

import { HomePage } from './pages/home.page';

export const routes: Route[] = [
  {
    path: '/',
    component: HomePage,
    resolve: () => ({ greeting: 'Hello comrade!' }),
  },
];
`;

export const PROVIDERS_TEMPLATE = `import { type Provider, type Type } from '@evojs/ussr';

import { CookieService } from './services/cookie.service';
import { CounterStore } from './stores/counter.store';

export const PROVIDERS: (Provider | Type)[] = [CookieService, CounterStore];
`;

export const ENV_DECLARATION_TEMPLATE = `/// <reference types="@evojs/ussr/scss" />

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface ImportMetaEnv {
  readonly EVO_APP_NAME: string;
}
`;

export const MAIN_SCSS_TEMPLATE = `html,
body {
  margin: 0;
  padding: 0;
}

body {
  color: #111;
  font-family: system-ui, sans-serif;
  line-height: 1.5;
}
`;

export const HOME_PAGE_TEMPLATE = `import { Head, useInjection } from '@evojs/ussr';
import { observer } from 'mobx-react';
import { type FunctionComponent } from 'preact';

import * as $ from './home.page.scss';
import { CounterStore } from '../stores/counter.store';

export const HomePage: FunctionComponent<HomePageProps> = observer((props) => {
  const { greeting } = props;
  const counter$ = useInjection(CounterStore);
  const appName = import.meta.env.EVO_APP_NAME;

  return (
    <main class={$.main}>
      <Head>
        <title>__PROJECT_NAME__</title>
        <link rel="icon" href="/favicon.svg" />
      </Head>
      <h1 class={$.title}>{greeting}</h1>
      <p>Welcome to the USSR (Universal Server-Side Renderer).</p>
      <p class={$.hint}>Your project <strong>{appName}</strong> is successfully powered by the USSR.</p>
      <section class={$.counter}>
        <p class={$.count}>Counter: {counter$.counter}</p>
        <button type="button" onClick={() => counter$.increment()}>Increment</button>
        <button type="button" onClick={() => counter$.reset()}>Reset</button>
      </section>
      <p class={$.hint}>The counter is kept in a cookie, so the server renders it too.</p>
    </main>
  );
});

export interface HomePageProps {
  greeting: string;
}
`;

export const HOME_PAGE_SCSS_TEMPLATE = `.main {
  margin: 0 auto;
  max-width: 100%;
  padding: 3rem 2rem;
  width: 700px;
}

.title {
  font-size: 2rem;
}

.hint {
  color: #666;
  font-size: 0.875rem;
}

.counter {
  align-items: center;
  display: flex;
  gap: 0.75rem;
}

.count {
  margin: 0;
}
`;

export const COOKIE_SERVICE_TEMPLATE = `import { Inject, Injectable, Optional, REQUEST, RESPONSE } from '@evojs/ussr';
import { type IncomingMessage, type ServerResponse } from 'node:http';

@Injectable()
export class CookieService {
  private readonly DEFAULT_MAX_AGE = 31536000;
  private readonly _cookies: Map<string, string>;

  constructor(
    @Inject(REQUEST) @Optional() private readonly _req?: IncomingMessage,
    @Inject(RESPONSE) @Optional() private readonly _res?: ServerResponse,
  ) {
    this._cookies = this._load(
      global.window ? document.cookie : this._req?.headers.cookie || '',
    );
  }

  get(name: string): string | undefined {
    return this._cookies.get(name);
  }

  set(name: string, value: string, options: CookieOptions = {}): void {
    const { path = '/', maxAge = this.DEFAULT_MAX_AGE, sameSite = 'lax' } = options;

    this._cookies.set(name, value);

    this._write(
      \`\${name}=\${encodeURIComponent(value)}; path=\${path}; max-age=\${maxAge}; samesite=\${sameSite}\`,
    );
  }

  unset(name: string, options: CookieOptions = {}): void {
    const { path = '/' } = options;

    this._cookies.delete(name);

    this._write(\`\${name}=; path=\${path}; max-age=0\`);
  }

  private _write(cookie: string): void {
    if (global.window) {
      document.cookie = cookie;

      return;
    }

    this._res?.appendHeader('set-cookie', cookie);
  }

  private _load(cookiesString: string): Map<string, string> {
    const cookies = new Map<string, string>();

    for (const part of cookiesString.split(';')) {
      const separatorIndex = part.indexOf('=');

      if (separatorIndex < 0) {
        continue;
      }

      const name = part.slice(0, separatorIndex).trim();

      if (!name) {
        continue;
      }

      let value = part.slice(separatorIndex + 1).trim();

      try {
        value = decodeURIComponent(value);
      } catch {}

      cookies.set(name, value);
    }

    return cookies;
  }
}

export interface CookieOptions {
  path?: string;
  maxAge?: number;
  sameSite?: 'lax' | 'none' | 'strict';
}
`;

export const COUNTER_STORE_TEMPLATE = `import { Injectable } from '@evojs/ussr';
import { action, makeObservable, observable } from 'mobx';

import { CookieService } from '../services/cookie.service';

const COUNTER_COOKIE = 'counter';

@Injectable()
export class CounterStore {
  counter: number;

  constructor(private readonly cookieService: CookieService) {
    this.counter = Number(cookieService.get(COUNTER_COOKIE)) || 0;

    makeObservable(this, {
      counter: observable,
      increment: action,
      reset: action,
    });
  }

  increment(): void {
    this.counter++;
    this.cookieService.set(COUNTER_COOKIE, String(this.counter));
  }

  reset(): void {
    this.counter = 0;
    this.cookieService.unset(COUNTER_COOKIE);
  }
}
`;

export const PROJECT_FILES: ProjectFile[] = [
  {
    path: 'package.json',
    content: PACKAGE_JSON_TEMPLATE,
  },
  {
    path: 'tsconfig.json',
    content: TSCONFIG_TEMPLATE,
  },
  {
    path: '.gitignore',
    content: GITIGNORE_TEMPLATE,
  },
  {
    path: '.env',
    content: ENV_TEMPLATE,
  },
  {
    path: 'README.md',
    content: README_TEMPLATE,
  },
  {
    path: 'public/favicon.svg',
    content: FAVICON_TEMPLATE,
  },
  {
    path: 'src/server.tsx',
    content: SERVER_TEMPLATE,
  },
  {
    path: 'src/browser.tsx',
    content: BROWSER_TEMPLATE,
  },
  {
    path: 'src/routes.ts',
    content: ROUTES_TEMPLATE,
  },
  {
    path: 'src/providers.ts',
    content: PROVIDERS_TEMPLATE,
  },
  {
    path: 'src/env.d.ts',
    content: ENV_DECLARATION_TEMPLATE,
  },
  {
    path: 'src/styles/main.scss',
    content: MAIN_SCSS_TEMPLATE,
  },
  {
    path: 'src/pages/home.page.tsx',
    content: HOME_PAGE_TEMPLATE,
  },
  {
    path: 'src/pages/home.page.scss',
    content: HOME_PAGE_SCSS_TEMPLATE,
  },
  {
    path: 'src/services/cookie.service.ts',
    content: COOKIE_SERVICE_TEMPLATE,
  },
  {
    path: 'src/stores/counter.store.ts',
    content: COUNTER_STORE_TEMPLATE,
  },
];

export interface ProjectFile {
  path: string;
  content: string;
}
