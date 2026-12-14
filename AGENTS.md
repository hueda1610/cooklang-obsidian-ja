# AGENTS.md

## 適用範囲と仕様の確認先

この指示はリポジトリ全体に適用する。

現行のソース、テスト、ビルド設定を判断の根拠とする。要件と設計は[日本語版の設計書](docs/ja/設計.md)にまとめている。`docs/superpowers/` の資料や、過去にルートに置かれた `plan.md`、`research.md` は古い設計資料で、現行仕様と異なる場合がある。特に過去の資料や `test-recipes/curry.0.png` では手順画像の番号が 0 から始まるが、現行の実装・テスト・更新履歴では 1 から始まる。

## プロジェクト概要

Cooklang エディタは、Cooklang レシピを編集・表示する TypeScript 製の Obsidian プラグイン。`.cook`、`.cook.md`、フロントマターに真偽値の `recipe: true` を持つ `.md` をレシピとして扱う。Markdown の後処理で `cook`・`cooklang` コードブロックと Markdown レシピのノート全体の埋め込みも表示する。Rollup で `src/main.ts` から Obsidian 用の CommonJS バンドルを生成する。

- Obsidian 1.8.0 以上に対応する。
- デスクトップとモバイルの両方で動作させる（`isDesktopOnly` は `false`）。実行時に Node.js 専用の機能への依存を増やさない。
- 依存関係は npm と `package-lock.json` で管理する。
- 開発環境は CI と同じ Node.js 24.x、npm 11.x に合わせる。`.github/workflows/` は `.nvmrc` を参照し、`package.json` の `engines` に対応範囲を定めている。

## セットアップとコマンド

| 作業 | コマンド | 補足 |
| --- | --- | --- |
| 指定バージョンでの依存関係の導入 | `npm ci` | 既存のロックファイルを使う場合の標準手順。 |
| 依存関係の追加・更新 | `npm install` | 変更された `package-lock.json` もコミットする。 |
| 開発用ビルドと変更監視 | `npm run dev` | 変更時に Rollup が再ビルドする。 |
| 型検査 | `npm run typecheck` | `svelte-check` と `tsc --noEmit` を順に実行する。 |
| 全テスト | `npm test` | Node.js 上で Vitest を 1 回実行する。 |
| 対象を絞ったテスト | `npm test -- src/utils/scaling.test.ts` | ファイル名または Vitest のフィルターを指定できる。 |
| テストの変更監視 | `npm run test:watch` | 手元で対話的に利用する。 |
| 本番ビルド | `npm run build` | TypeScript の `noEmitOnError` を有効にした Rollup で `main.js` と `styles.css` を生成する。 |
| コミットメッセージの検査 | `npm run commitlint` | `origin/main` 以降を検査する。なければ `main` を基準にする。変更する場合は `COMMITLINT_FROM` で指定する。 |
| 手元で CI と同じ検査を実行 | `npm run check` | コミットメッセージ、型検査、全テスト、本番ビルドの順に実行する。 |

ソース用のリンターや整形コマンドは用意していない。実行したと報告しないこと。変更と関係のない箇所を整形しない。単独の `tsc --noEmit` では、Rollup のビルド範囲外にある型宣言や依存関係のエラーが出ることもある。これだけで合否を判断せず、プロジェクトの型検査と本番ビルドを実行する。以前の `instal-deps` は現行のセットアップには使わない。

## ファイル構成

- `src/main.ts` でプラグインの起動・終了、設定読み込み、ビューと拡張子、コマンド、メニュー、Markdown の後処理、レシピの自動判別を管理する。
- `src/cookView.ts` の `CookView` はプレビュー専用の `TextFileView`。表示モード、倍率、現在の手順を保存・復元し、プレビューと PDF 出力の起点になる。ソースの編集には Obsidian 標準の `MarkdownView` を使う。
- `src/services/RecipeSessions.ts` はペイン（`WorkspaceLeaf`）ごとにセッションを管理する。ソースとプレビューを切り替えてもタイマー、倍率、手順の位置、チェック済みの材料を保持する。
- `src/services/RecipeViewRouter.ts` は表示モードの切り替え、`src/services/RecipeConversion.ts` はレシピのファイル形式の変換を担う。
- `src/services/ParserService.ts` は Cooklang の WASM パーサーを一度だけ初期化し、共通の解析処理を提供する。
- `src/services/TimerService.ts` はタイマーの定期処理、Howler による音声再生、通知、後始末を担う。
- `src/ui/` には Svelte 5 の画面と Obsidian との連携処理を置く。`RecipePreview.svelte` は通常のプレビュー、`RecipeEmbed.svelte` は簡易表示を構成する。共通の状態とコールバックの型は `src/ui/types.ts` にある。
- `src/renderers/recipePdf.ts` は PDF を生成する。
- `src/utils/` にデータの変換や表示モデルを作る純粋関数と対応する `*.test.ts` を置く。
- `src/mode/cook/` は Cooklang の構文を解析して標準エディタに装飾を加える。標準の Markdown 言語機能は残す。
- `src/settings.ts` には Obsidian の設定画面、`src/utils/cooklangSettings.ts` と `src/utils/recipeTemplate.ts` には設定と雛形の既定値・復元処理を置く。
- `src/styles.scss` にはエディタ、プレビュー、Markdown 埋め込みのスタイルを置く。
- `test-recipes/` に Obsidian で手動確認するためのサンプルがある。
- `manifest.json`、`rollup.config.js`、`vitest.config.ts`、`tsconfig.json` で動作環境、ビルド、テストを設定する。

### 画面表示の流れ

```text
.cook ファイルまたは Markdown レシピ
  → CookPlugin が登録したビューへの切り替え
  → CookView で ParserService.initialize() / parse() を実行
  → セッションの状態と操作用のコールバックを表示モデルに反映
  → CookViewRoot → RecipePreview → 各コンポーネント
  → Obsidian の DOM と保管庫 API

Markdown 内の cook / cooklang コードブロックまたはノート全体の埋め込み
  → 登録した Markdown の後処理
  → RecipeEmbedChild → RecipeEmbedSession
  → ParserService.initialize() / parse() → 読み取り専用の表示モデル
  → RecipeEmbed → IngredientList と MethodSteps
  → Obsidian の DOM と保管庫 API
```

## 設計上の制約

- `ParserService` はシングルトンを維持し、初期化を繰り返し呼んでも一度しか実行されないようにする。WASM バインディングはグローバルな状態を共有する。独立したパーサーや WASM インスタンスを複数作ると状態が壊れるおそれがある。プラグインの起動完了前に解析する可能性がある処理では、必ず `initialize()` の完了を待つ。
- ペインごとのセッションはプラグインが所有する。`CookView` は表示モデルとコールバックを介してその状態を読み書きする。UI コンポーネントで同じ状態を重複管理しない。
- プレビューでは `mode`、`scale`、`currentStep` を保存する。標準エディタの状態管理は Obsidian に任せる。同じファイルでソースとプレビューを切り替えた場合は、材料のチェックと作動中のタイマーをメモリ上に保持する。別のファイルに移動したとき、ペインを閉じたとき、ファイルを削除したとき、プラグインを停止したときに破棄する。
- 人数変更時は意図的に 2 回解析する。表示用の分量は現在の倍率で求め、基準人数は倍率を指定せずに解析した結果から求める。倍率適用後のレシピから基準人数を逆算しない。
- 手順の追跡には、全セクションを通じて 0 から始まる一連の番号を使う。手順画像は 1 から始まり、最初の画像は `Recipe.1.jpg` になる。両者の変換を明示する。
- 保管庫内のレシピ画像はレシピと同じフォルダーに置く。メイン画像はレシピの拡張子（`.cook.md` は全体）を除いた名前に合わせ、手順画像には番号を付ける。表示用 URL には `app.vault.getResourcePath()` を使う。
- Cooklang のレシピ参照は `ObsidianRecipeHost.resolveReference()` で保管庫のルートを基準に解決する。優先順は `.cook`、真偽値の `recipe: true` を持つ `.md`、`.cook.md`。Wiki リンクを開くときは、参照元のレシピ、コードブロックならそれを含む Markdown ノートのパスを渡す。
- Markdown の埋め込みは大半のユーザー設定を引き継ぐ。`embedSettings()` は共有の設定オブジェクトを変更せずに複製し、画像、タイマー操作、手順の進捗管理、2 列表示を無効にする。
- フロントマターで検出した Markdown レシピでは、ビューの一時的な切り替えに `sync: true` を使い、「戻る」で直前のノートに戻れるようにする。
- タイマーや定期処理を停止し、音声リソースを解放する。所有するエディタの破棄やイベント登録の解除は Obsidian のライフサイクルに合わせて行う。
- Rollup のプラグインの先頭に WASM を置き、`cooklang_wasm_bg.wasm` の同期処理を維持する。`obsidian`、`codemirror`、`@codemirror/state`、`@codemirror/view` は外部依存のままにする。Obsidian 内でトークンタグのインスタンスの互換性が崩れないように、独立した Cooklang 言語機能と対応する Lezer のハイライターを一緒にバンドルする。

## 実装規約

- プロジェクト全体で書式は統一されていないため、周囲のコードに合わせる。新しい TypeScript ファイルでは、インデントに空白 4 文字、文字列にシングルクォート、クラスのファイル名に PascalCase、ユーティリティのファイル名に camelCase を使うことが多い。
- `tsconfig.json` の検査、特に `noImplicitAny`、`strictNullChecks`、`isolatedModules` を維持する。新たに `any` を増やすのを避け、具体的な型を使う。
- 計算、パーサーが返す値の正規化、並べ替え、パス照合は純粋関数にまとめる。型のみのインポートや、必要なプロパティだけを表した小さな型・ジェネリクスを使い、Node.js 上の Vitest で実行できるようにする。
- 並べ替えが明示的に必要な機能を除き、Cooklang パーサーの返す順序と初出順を維持する。複数のテストがこの順序を前提とする。
- DOM の組み立ては表示層に置く。Obsidian API で DOM を直接扱う場合は、HTML 文字列の組み立てを避け、`createDiv`、`createEl`、`createSpan`、`appendText`、`empty` などのヘルパーを使う。
- マークアップとセレクターを対応させる。新しいプラグイン用クラス名には `cook-` を付ける。プレビューと埋め込みそれぞれにスタイルの適用範囲を絞る。用途に応じた Obsidian の CSS 変数を使い、狭いペインやモバイルでもコンテナー幅に合わせて表示する。
- 描画に影響する新しい設定には原則として `CooklangSettings` の型付き既定値、設定画面の操作項目、`saveData` による保存、開いているレシピの再描画を用意する。Markdown 埋め込みに適用するかも明確に決める。
- 旧式のスタブ `src/lib/codemirror.js` は大幅に変更しない。現行の構文対応には `src/mode/cook/` と CodeMirror 6 のパッケージを使う。
- README に記載したプライバシー方針を守る。テレメトリー、データ収集、新しい外部通信の追加には、製品方針の明示的な決定と対応する文書の更新が必要。

## モバイル WebView との互換性

- iOS の WKWebView と Android の WebView を主要な動作環境として扱う。`button`、`a`、`input`、`label`、`details`、`summary` など、意味のある標準要素を優先する。キーボード、タッチ、支援技術、合成クリックで同じ処理を使えるようにする。
- 単発の操作には `click` または `change` を使う。ポインターイベントはスライダーなどの連続操作に限る。同じ操作にタッチとマウスの処理を重複して登録しない。
- `pointerup` や `pointercancel` のハンドラー内で操作中の要素を同期的に削除・置換・再描画しない。範囲入力では暗黙のポインターキャプチャが起きることがある。キャプチャがあれば解放し、要素の破棄を次のタスク以降に回す。Android WebView がポインターの後処理を終えてスクロールを再開できるようにする。
- ホストアプリ内ではジェスチャーをどの要素が受け持つか明確にする。横スライダーをホストのスワイプ移動より優先する場合は `touch-action: none` を指定し、`pointerdown` でポインターをキャプチャし、一連のイベントすべての伝播を止める。Svelte 5 の宣言的なポインターハンドラーにはイベント委譲がある。Obsidian の祖先要素に届く前に伝播を止めるときは、コンポーネントのアクションで要素に直接リスナーを付ける。モバイル版 Obsidian が旧式のタッチイベントも監視する場合は、伝播だけを止めるタッチリスナーを併用してよい。ポインターで行う処理は重複させない。スライダーから操作を始めた場合は値の調整に専念し、ページはスクロールしない。新しい範囲入力の初期値は可能な限り両端を避け、刻み幅に合わせる。
- 指などで操作する独自のコントロールには、レイアウトが許す限り 48 CSS ピクセル以上の操作領域を確保する。余白を使って記号は小さく保ち、隣の操作と間隔を取る。ホバー時だけの反応は `(hover: hover) and (pointer: fine)` に限定し、タッチには `:active` で応答する。
- フォーム要素の標準スタイルを置き換えるときは `appearance: none` と `-webkit-appearance: none` の両方を指定する。フォーカス時の輪郭、読み上げ用の名前、キーボード操作を維持する。
- 再描画後にコードでフォーカスを移すとき、特にポップオーバーや範囲入力では `{ preventScroll: true }` を使い、未対応時の処理も用意する。毎秒またはドラッグ中に連続で変わる値には `aria-live` を使わない。操作要素の名前や `aria-valuetext` で現在値を取得できるようにし、VoiceOver や TalkBack が連続で読み上げるのを防ぐ。
- 内側に余白のあるペインでビューポート幅を基準にしたサイズ指定を避ける。`width: 100%`、`max-width: 100%`、`box-sizing: border-box` を使い、コンテナーに合わせる。初期画面の外にある手順画像は遅延読み込みにし、モバイルのメモリ使用量やデコード負荷を抑える。

## テストと完了条件

- 純粋関数の動作を変更したら同じ場所の `*.test.ts` を追加・更新する。Vitest の対象は `src/**/*.test.ts`。
- Node.js のテストでは `obsidian` の実行時インポートを避ける。Obsidian のビューを Vitest 内で生成せず、ロジックを純粋関数に切り出す。
- 開発中は変更に直接関係する最小範囲のテストを実行し、コードの引き渡し前には `npm run check` を実行する。
- Obsidian の自動統合テストはない。DOM、ライフサイクル、CSS を変更したら、変更範囲に応じて Obsidian でも手動確認する。再ビルド後にプラグインを再読み込みまたは再有効化し、該当する編集とプレビューの流れを確認する。レイアウトを変更したら明暗両テーマと狭いペイン・モバイル幅で確認する。共通の表示処理を変更したら Markdown のコードブロックの埋め込みも確認する。
- タッチ操作を変更した場合は、利用できる実機で iOS と Android の両方を確認する。範囲スライダーが中央から始まること、スライダー上で始めた操作はスクロールや画面移動を起こさず値を調整できること、外側で始めた操作ではスクロールできること、ポインター操作のキャンセル後も選択できることを確かめる。隣接する各操作をタップし、端末を回転させ、VoiceOver と TalkBack がタイマーの経過を毎秒読み上げないことも確認する。
- ローカルでの手動確認には `<保管庫>/.obsidian/plugins/cooklang-obsidian` からリポジトリへのシンボリックリンクを使える。`test-recipes/curry.cook` を最初のサンプルにする。
- ビルドの警告と失敗を区別し、`main.js` と `styles.css` の両方が実際に生成されたことを確認する。

## 生成物、コミット、リリース

- `main.js` と `styles.css` は Git の管理対象外の生成物。直接編集したりコミットしたりしない。
- `node_modules`、`build/`、生成された WASM、ソースマップ、Obsidian のローカル設定 `data.json` をコミットしない。
- プルリクエストの CI はコミットメッセージを検査し、`npm ci`、`npm run typecheck`、`npm test`、`npm run build` を順に実行する。手元では依存関係を導入した後、`npm run check` で同じ検査を行う。コミットの件名には `feat:`、`fix:`、`docs:`、`test:`、`refactor:`、`ci:`、`chore:` などの Conventional Commits の形式を使う。
- Release Please がリリース用プルリクエスト、`CHANGELOG.md`、`package.json`・`package-lock.json`・`manifest.json`・`.release-please-manifest.json` のバージョン同期、タグ、GitHub のリリースを管理する。リリース手順の変更が明示的に依頼された場合を除き、手動でバージョンを上げたりリリースタグを作ったりしない。
