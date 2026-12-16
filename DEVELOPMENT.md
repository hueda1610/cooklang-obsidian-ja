# 開発の手順

## 開発環境を準備する

[Node.js 24 LTS](https://nodejs.org/) と npm 11 を使います。[nvm](https://github.com/nvm-sh/nvm) を利用している場合は、リポジトリのルートで次のコマンドを実行すると、CI と同じ `.nvmrc` の指定に合わせられます。

```sh
nvm install
nvm use
```

## Obsidian で動作を確認する

1. リポジトリのルートから、テスト用の保管庫の `.obsidian/plugins/cooklang-obsidian` に開発版を配置します。macOS や Linux では次のようにシンボリックリンクを作れます。`vault` は保管庫の実際のパスに置き換えてください。既に同じ ID のプラグインがある場合は別の保管庫を使えます。

   ```sh
   vault="$HOME/Documents/Knowledge"
   mkdir -p "$vault/.obsidian/plugins"
   ln -s "$PWD" "$vault/.obsidian/plugins/cooklang-obsidian"
   ```

2. リポジトリのルートで依存関係を導入し、本番用にビルドします。

   ```sh
   npm ci
   npm run build
   ```

3. Obsidian の設定で「コミュニティプラグイン」を開き、開発版を有効にします。リンクを使わない場合は、ビルド後の `main.js`、`styles.css`、`manifest.json` を上記のプラグインフォルダーにコピーしてから有効にしてください。
4. `test-recipes/` のサンプルを保管庫にコピーし、ソース、プレビュー、Markdown への埋め込みを確認します。変更するたびにビルドしてプラグインを無効化し、再び有効にします。`npm run dev` ではファイルの変更を監視して再ビルドできます。

## 提出前の確認

プルリクエストの CI はコミットメッセージ、型検査、テスト、本番ビルドの順に確認します。依存関係の導入後、プッシュ前に同じ検査を手元で実行します。

```sh
npm run check
```

`npm run commitlint` は `origin/main` 以降のコミットだけを対象にします。`origin/main` がない場合は `main` が基準です。別の基準を使うときは環境変数 `COMMITLINT_FROM` を指定します。

実装規約と手動確認の項目は [AGENTS.md](AGENTS.md)、日本語の数量・時間の扱いや設定の仕様は[日本語版の設計書](docs/ja/設計.md)を参照してください。
