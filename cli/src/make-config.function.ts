import autoprefixer from 'autoprefixer';
import browserslist from 'browserslist';
import { CleanWebpackPlugin } from 'clean-webpack-plugin';
import CopyPlugin from 'copy-webpack-plugin';
import CssMinimizerPlugin from 'css-minimizer-webpack-plugin';
import dotenv from 'dotenv';
import MiniCssExtractPlugin from 'mini-css-extract-plugin';
import crypto from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import NodemonPlugin from 'nodemon-webpack-plugin';
import { Logger } from 'sass';
import { TsconfigPathsPlugin } from 'tsconfig-paths-webpack-plugin';
import {
  type Configuration,
  DefinePlugin,
  type ModuleOptions,
  SourceMapDevToolPlugin,
} from 'webpack';

import { svgSass } from './svg-sass.function';

export const WEBPACK_STATS = {
  colors: true,
  preset: 'errors-warnings',
};

const SINGLETON_MODULES = ['mobx', 'mobx-react', 'mobx-react-lite'];

const makeSingletonAlias = (pwd: string): {
  [name: string]: string;
} => {
  const alias: {
    [name: string]: string;
  } = {};

  for (const name of SINGLETON_MODULES) {
    try {
      alias[`${name}$`] = require.resolve(
        name,
        {
          paths: [pwd],
        },
      );
    } catch {
      continue;
    }
  }

  return alias;
};

// Webpack resolves preact to different builds depending on how it is consumed:
// app code `import`s preact (esm builds via the `import` condition), while the
// cjs code of ussr, preact-render-to-string and preact/compat `require()`s it
// (cjs builds via the `require` condition). Each build keeps its own `options`
// registry, which breaks hooks during SSR: hooks register `options.__r` on the
// esm build, but the server renderer reads `options.__r` from the cjs build, so
// the hook state pointer (`currentComponent`) is never set and `useState` throws
// "Cannot read properties of undefined (reading '__H')". Forcing every preact
// entry point to the same esm build guarantees a single preact instance.
const PREACT_ESM_BUILDS: {
  [request: string]: string;
} = {
  'preact$': 'dist/preact.mjs',
  'preact/hooks$': 'hooks/dist/hooks.mjs',
  'preact/compat$': 'compat/dist/compat.mjs',
  'preact/jsx-runtime$': 'jsx-runtime/dist/jsxRuntime.mjs',
  'preact/jsx-dev-runtime$': 'jsx-runtime/dist/jsxRuntime.mjs',
};

const makePreactAlias = (pwd: string): {
  [name: string]: string;
} => {
  const alias: {
    [name: string]: string;
  } = {};

  try {
    const preactRoot = dirname(
      require.resolve(
        'preact/package.json',
        {
          paths: [pwd],
        },
      ),
    );

    for (const [request, build] of Object.entries(PREACT_ESM_BUILDS)) {
      alias[request] = join(preactRoot, build);
    }
  } catch {
    // preact is optional: projects without it keep the default resolution.
  }

  return alias;
};

export const makeConfig = (mode: string, pwd: string): Configuration[] => {
  const isProd = mode === 'production';
  const cwd = (path?: string): string => path ? join(pwd, path) : pwd;
  const tsconfigPath = cwd('tsconfig.json');

  dotenv.config(
    {
      path: cwd('.env'),
      override: true,
    },
  );

  const dotenvFile = cwd(`.env.${mode}`);

  if (existsSync(dotenvFile)) {
    dotenv.config(
      {
        path: dotenvFile,
        override: true,
      },
    );
  }

  const commonConfig: Configuration = {
    mode: isProd ? 'production' : 'development',
    stats: 'errors-only',
    performance: {
      hints: false,
      maxEntrypointSize: 512000,
      maxAssetSize: 512000,
    },
    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.jsx'],
      plugins: [
        new TsconfigPathsPlugin(
          {
            configFile: tsconfigPath,
          },
        ),
      ],
      alias: {
        'react': 'preact/compat',
        'react-dom': 'preact/compat',
        ...makeSingletonAlias(pwd),
        ...makePreactAlias(pwd),
      },
    },
  };

  const commonRules: ModuleOptions['rules'] = [
    {
      test: /\.tsx?$/,
      use: [
        {
          loader: 'ts-loader',
          options: {
            configFile: tsconfigPath,
            transpileOnly: true,
          },
        },
      ],
      // exclude: /node_modules/,
    },
  ];

  const commonPlugins = [
    new DefinePlugin(
      Object.entries(process.env)
        .filter(([k]) => k.startsWith('EVO_'))
        .reduce(
          (o, [k, v]) => {
            o[`import.meta.env.${k}`] = `"${v}"`;

            return o;
          },
          {},
        ),
    ),
    new MiniCssExtractPlugin(
      {
        filename: '[name].css',
      },
    ),
    isProd
      ? null
      : new SourceMapDevToolPlugin(
        {
          filename: '[name][ext].map',
          exclude: ['vendor.js'],
          sourceRoot: '../',
          moduleFilenameTemplate: '[resource-path]',
          fallbackModuleFilenameTemplate: '[resource-path]',
        },
      ),
  ].filter(Boolean);

  function hashBase64(data: string): string {
    return crypto
      .createHash('md5')
      .update(data)
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/[=]+$/, '');
  }

  const cssLoaderModules = {
    // auto: true,
    mode: 'local',
    localIdentName: isProd ? '[hash:base64:8]' : '[local]_[hash:base64:8]',
    getLocalIdent: (
      loaderContext: any,
      localIdentName: string,
      localName: string,
      options: any,
    ) => {
      const hash = hashBase64(localName);

      const interpolatedName = localIdentName
        .replace(/\[local\]/g, localName)
        .replace(/\[hash:base64:(\d+)\]/g, (_, hashLength) => hash.slice(0, +hashLength));

      return interpolatedName;
    },
  };

  const sassLoaderOptions = {
    sourceMap: !isProd,
    warnRuleAsWarning: false,
    sassOptions: {
      quietDeps: true,
      logger: Logger.silent,
      loadPaths: [cwd()],
      functions: {
        ...svgSass(cwd()),
      },
    },
  };

  // webpack resolves browser features from browserslist, which also drives the ecma level
  // of the default js minimizer. It throws when the target is requested without a config.
  const browserTarget = browserslist.findConfig(cwd()) ? 'browserslist' : 'web';

  const postcssLoader = {
    loader: 'postcss-loader',
    options: {
      sourceMap: !isProd,
      postcssOptions: {
        plugins: [autoprefixer()],
      },
    },
  };

  return [
    {
      ...commonConfig,
      target: 'node',
      entry: cwd('src/server.tsx'),
      devtool: false,
      output: {
        filename: 'main.js',
        path: cwd('dist/'),
        clean: false,
        devtoolModuleFilenameTemplate: '[resource-path]',
        devtoolFallbackModuleFilenameTemplate: '[resource-path]',
      },
      optimization: {
        splitChunks: {
          chunks: 'async',
        },
      },
      plugins: [
        ...commonPlugins,
        new NodemonPlugin(
          {
            script: cwd('dist/main.js'),
            watch: [cwd('dist/')],
          },
        ),
      ],
      module: {
        rules: [
          ...commonRules,
          {
            test: /\.(css|scss|sass)$/,
            exclude: /node_modules/,
            use: [
              {
                loader: MiniCssExtractPlugin.loader,
                options: {
                  emit: false,
                  esModule: false,
                },
              },
              {
                loader: 'css-loader',
                options: {
                  modules: cssLoaderModules,
                  url: false,
                },
              },
              {
                loader: 'sass-loader',
                options: sassLoaderOptions,
              },
            ],
          },
        ],
      },
    },
    {
      ...commonConfig,
      target: browserTarget,
      entry: {
        app: cwd('src/browser.tsx'),
      },
      devtool: false,
      output: {
        filename: '[name].js',
        path: cwd('dist/public/'),
        clean: false,
        devtoolModuleFilenameTemplate: '[resource-path]',
        devtoolFallbackModuleFilenameTemplate: '[resource-path]',
      },
      optimization: {
        minimizer: ['...', new CssMinimizerPlugin()],
        splitChunks: {
          cacheGroups: {
            vendor: {
              test: /node_modules/,
              name: 'vendor',
              chunks: 'all',
            },
          },
        },
      },
      plugins: [
        ...commonPlugins,
        new CopyPlugin(
          {
            patterns: [
              {
                from: cwd('public/'),
                to: cwd('dist/public/'),
              },
            ],
            options: {
              concurrency: 100,
            },
          },
        ),
        new CleanWebpackPlugin(
          {
            protectWebpackAssets: false,
            cleanAfterEveryBuildPatterns: [cwd('dist/**/*.LICENSE.txt')],
          },
        ),
      ],
      module: {
        rules: [
          ...commonRules,
          {
            test: /\.(css|scss|sass)$/,
            exclude: /node_modules/,
            use: [
              {
                loader: MiniCssExtractPlugin.loader,
                options: {
                  esModule: false,
                },
              },
              {
                loader: 'css-loader',
                options: {
                  modules: cssLoaderModules,
                  url: {
                    filter: (url) => !url.startsWith('/'),
                  },
                },
              },
              postcssLoader,
              {
                loader: 'sass-loader',
                options: sassLoaderOptions,
              },
            ],
          },
        ],
      },
    },
  ];
};
