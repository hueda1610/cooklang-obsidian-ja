import typescript from '@rollup/plugin-typescript';
import {nodeResolve} from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import url from '@rollup/plugin-url';
import wasm from '@rollup/plugin-wasm';
import svelte from 'rollup-plugin-svelte';
import * as sass from 'sass';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import svelteConfig from './svelte.config.js';

const isProd = (process.env.BUILD === 'production');
const banner =
`/*
このファイルは Rollup が自動生成しました。
ソースコードはプラグインの GitHub リポジトリで確認できます。
*/
`;

function sassStyles() {
  let css;

  return {
    name: 'sass-styles',
    buildStart() {
      const result = sass.compile('src/styles.scss', {style: 'compressed'});
      css = result.css;

      for (const loadedUrl of result.loadedUrls) {
        if (loadedUrl.protocol === 'file:') {
          this.addWatchFile(fileURLToPath(loadedUrl));
        }
      }
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'styles.css',
        source: css
      });
    }
  };
}

function textAssets() {
  return {
    name: 'text-assets',
    load(id) {
      if (!id.endsWith('.md') && !id.endsWith('.compressed.json')) return null;
      const data = readFileSync(id, 'utf8');
      return `export default ${JSON.stringify(id.endsWith('.md') ? data : JSON.parse(data))};`;
    }
  };
}

function isKnownDependencyCycle(warning) {
  if (warning.code !== 'CIRCULAR_DEPENDENCY' || !warning.ids?.length) {
    return false;
  }

  const dependencyPaths = [
    '/node_modules/mathjs/',
    '/node_modules/svelte/'
  ];

  return dependencyPaths.some(dependencyPath =>
    warning.ids.every(id =>
      id.replaceAll('\\', '/').includes(dependencyPath)
    )
  );
}

export default {
  input: 'src/main.ts',
  onwarn(warning, warn) {
    if (!isKnownDependencyCycle(warning)) {
      warn(warning);
    }
  },
  output: {
    file: 'main.js',
    sourcemap: 'inline',
    sourcemapExcludeSources: isProd,
    format: 'cjs',
    exports: 'default',
    banner,
    inlineDynamicImports: true
  },
  // 標準エディタの拡張は Obsidian と同じ state / view を使う。
  // Lezer のトークンタグの世代が混在しないよう、Cooklang の言語定義と
  // ハイライターは一緒にバンドルする。
  external: ['obsidian', 'codemirror', '@codemirror/state', '@codemirror/view'],
  plugins: [
    // WASM のインポートを先に処理するため、このプラグインは必ず先頭に置く。
    wasm({
      sync: [
        '**/cooklang_wasm_bg.wasm'
      ],
      maxFileSize: 10000000 // WASM の上限は 10 MB。
    }),
    svelte({
      ...svelteConfig,
      emitCss: false,
      compilerOptions: {
        ...svelteConfig.compilerOptions,
        dev: !isProd
      }
    }),
    typescript({
      tsconfig: './tsconfig.json',
      outDir: '.',
      noEmitOnError: true,
      sourceMap: true,
      inlineSources: !isProd
    }),
    nodeResolve({
      browser: true,
      preferBuiltins: false,
      extensions: ['.js', '.ts', '.svelte']
    }),
    commonjs({
      include: ['node_modules/**', 'src/mode/**']
    }),
    textAssets(),
    sassStyles(),
    url({
      include: ['**/*.mp3'],
      limit: 100000
    })
  ]
};
