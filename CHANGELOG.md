# 更新履歴

## [0.16.0](https://github.com/cooklang/cooklang-obsidian/compare/0.15.1...0.16.0) (2026-12-12)


### 新機能

* プレビューから印刷用のレシピを PDF に書き出せるようにしました。 ([#191](https://github.com/cooklang/cooklang-obsidian/issues/191)) ([347f18f](https://github.com/cooklang/cooklang-obsidian/commit/347f18f760488f2b445b85c8e3f41ef4c20df1f3))


### 不具合の修正

* **依存ライブラリ** @cooklang/cooklang を 0.20.0 に更新しました。 ([#192](https://github.com/cooklang/cooklang-obsidian/issues/192)) ([1624ff8](https://github.com/cooklang/cooklang-obsidian/commit/1624ff83802113fcbae801f17db51e4a45555ff8))

## [0.15.1](https://github.com/cooklang/cooklang-obsidian/compare/0.15.0...0.15.1) (2026-10-24)


### 不具合の修正

* レシピの表示切り替えが中断されたとき、再試行前にほかの処理を実行できるようにしました。 ([#182](https://github.com/cooklang/cooklang-obsidian/issues/182)) ([def10a7](https://github.com/cooklang/cooklang-obsidian/commit/def10a772558ac5ffa303222e02261397390dd6c))

## [0.15.0](https://github.com/cooklang/cooklang-obsidian/compare/0.14.0...0.15.0) (2026-10-24)


### 新機能

* RecipeHostAdapter に openWikiLink メソッドを追加し、ObsidianRecipeHost に実装しました。 ([f502dd2](https://github.com/cooklang/cooklang-obsidian/commit/f502dd2c37552ed84c9128dccfda60bc980d4af3))
* 手順内の Wiki リンクとウェブリンクを表示できるようにしました。 ([6da72ef](https://github.com/cooklang/cooklang-obsidian/commit/6da72ef02b70474b32a67508bc054320373513fe))


### 不具合の修正

* 調理器具名に Obsidian 標準のタグ用スタイルが適用される問題を修正しました。 ([#181](https://github.com/cooklang/cooklang-obsidian/issues/181)) ([0a42e08](https://github.com/cooklang/cooklang-obsidian/commit/0a42e0824e41479fd62362ef8246c7d4dd458774))
* 表示切り替えが中断されても、既定のプレビュー設定を維持するようにしました。 ([#180](https://github.com/cooklang/cooklang-obsidian/issues/180)) ([dbd9fd8](https://github.com/cooklang/cooklang-obsidian/commit/dbd9fd8b544895eb101d110c0c574f419956ef17))

## [0.14.0](https://github.com/cooklang/cooklang-obsidian/compare/0.13.0...0.14.0) (2026-09-21)


### 新機能

* レシピのソースを Obsidian 標準のエディタで編集できるようにしました。 ([#149](https://github.com/cooklang/cooklang-obsidian/issues/149)) ([e564d5d](https://github.com/cooklang/cooklang-obsidian/commit/e564d5d06531092ffa9809aafcf7141fcfd887a8))

## [0.13.0](https://github.com/cooklang/cooklang-obsidian/compare/0.12.0...0.13.0) (2026-09-20)


### 新機能

* Markdown ファイルをレシピとして扱う機能を拡充しました。 ([#147](https://github.com/cooklang/cooklang-obsidian/issues/147)) ([1d79902](https://github.com/cooklang/cooklang-obsidian/commit/1d799028b743bc7b8f86eebebc92a7b5d08fde1c))

## [0.12.0](https://github.com/cooklang/cooklang-obsidian/compare/0.11.11...0.12.0) (2026-09-20)


### 新機能

* レシピのプレビューと参照先の分量調整を改善しました。 ([ed77468](https://github.com/cooklang/cooklang-obsidian/commit/ed7746872e1d403608f66ff14160f1ed42d4cc55))
* レシピ参照とメタデータの表示を改善しました。 ([72561ea](https://github.com/cooklang/cooklang-obsidian/commit/72561ea5621274431f0ac787a783eaec2bf00d89))


### 不具合の修正

* 手順に明示的に入れた改行を保持するようにしました。 ([ccb2eb3](https://github.com/cooklang/cooklang-obsidian/commit/ccb2eb38231685541db61f4f3c520a28daba6b4d))
* タイマーの通知をすべて閉じるまでアラームが鳴り続けるようにしました。 ([#146](https://github.com/cooklang/cooklang-obsidian/issues/146)) ([242af6e](https://github.com/cooklang/cooklang-obsidian/commit/242af6e8124bc17634050c0f395c1f8ecdcda589))
* 名前のあるセクションが一つだけの場合も見出しを表示するようにしました。 ([94ab3c3](https://github.com/cooklang/cooklang-obsidian/commit/94ab3c36182ffe1ffdafea977a117acf659e44c0))

## [0.11.11](https://github.com/cooklang/cooklang-obsidian/compare/0.11.10...0.11.11) (2026-08-28)


### 不具合の修正

* 略記した下ごしらえの指示をプレビューに表示するようにしました。 ([#141](https://github.com/cooklang/cooklang-obsidian/issues/141)) ([6274de1](https://github.com/cooklang/cooklang-obsidian/commit/6274de1df03fad566945d3daab394bd5d5954dcd))

## [0.11.10](https://github.com/cooklang/cooklang-obsidian/compare/0.11.9...0.11.10) (2026-08-28)


### 不具合の修正

* エディタでの変更を自動保存するようにしました。 ([#137](https://github.com/cooklang/cooklang-obsidian/issues/137)) ([8e8b066](https://github.com/cooklang/cooklang-obsidian/commit/8e8b06656e8ab62fb605b02501ebd914ddd8fee8))
* モバイルでのエディタとタイマーの動作を改善しました。 ([#138](https://github.com/cooklang/cooklang-obsidian/issues/138)) ([deee01d](https://github.com/cooklang/cooklang-obsidian/commit/deee01d7f3d3a9f9258247b2214e03df2a1cd499))
* エディタで構文の色分けが再び機能するようにしました。 ([#140](https://github.com/cooklang/cooklang-obsidian/issues/140)) ([844b33f](https://github.com/cooklang/cooklang-obsidian/commit/844b33f5f9b8ed9196ae66b0105fd63f81cb5ac2))

## [0.11.9](https://github.com/cooklang/cooklang-obsidian/compare/0.11.8...0.11.9) (2026-08-18)


### 不具合の修正

* Android でエディタが表示領域全体を使うようにしました。 ([#134](https://github.com/cooklang/cooklang-obsidian/issues/134)) ([2b66d0f](https://github.com/cooklang/cooklang-obsidian/commit/2b66d0fe48ed20fa8c08ac65571fbfff2962ab2b))

## [0.11.8](https://github.com/cooklang/cooklang-obsidian/compare/0.11.7...0.11.8) (2026-08-18)


### 不具合の修正

* モバイル版の標準エディタと同じレイアウトにしました。 ([#132](https://github.com/cooklang/cooklang-obsidian/issues/132)) ([0411507](https://github.com/cooklang/cooklang-obsidian/commit/0411507277b2feb4bc693c9199b039e51f8b8dc2))

## [0.11.7](https://github.com/cooklang/cooklang-obsidian/compare/0.11.6...0.11.7) (2026-08-18)


### 不具合の修正

* モバイルでキーボードの大きさが変わっても入力位置が見えるようにしました。 ([#129](https://github.com/cooklang/cooklang-obsidian/issues/129)) ([ae032bb](https://github.com/cooklang/cooklang-obsidian/commit/ae032bbf20bf88b6ecfbbc6d4323b49420bb5a8d))

## [0.11.6](https://github.com/cooklang/cooklang-obsidian/compare/0.11.5...0.11.6) (2026-08-17)


### 不具合の修正

* モバイルでキーボードの上にコードエディタが表示されるようにしました。 ([#127](https://github.com/cooklang/cooklang-obsidian/issues/127)) ([f51dcd0](https://github.com/cooklang/cooklang-obsidian/commit/f51dcd04780a70eca703ea06813976f5e5db63e0))

## [0.11.5](https://github.com/cooklang/cooklang-obsidian/compare/0.11.4...0.11.5) (2026-08-17)


### 不具合の修正

* Cooklang エディタに Obsidian の配色を適用しました。 ([#125](https://github.com/cooklang/cooklang-obsidian/issues/125)) ([3966389](https://github.com/cooklang/cooklang-obsidian/commit/39663898e16ba93f8019afe3a8ae2e6413ffb782))

## [0.11.4](https://github.com/cooklang/cooklang-obsidian/compare/0.11.3...0.11.4) (2026-08-13)


### 不具合の修正

* タイマーのスライダー操作で画面が移動しないようにしました。 ([#123](https://github.com/cooklang/cooklang-obsidian/issues/123)) ([9ea217e](https://github.com/cooklang/cooklang-obsidian/commit/9ea217e3900873f67e17613908fe46786553fc4c))

## [0.11.3](https://github.com/cooklang/cooklang-obsidian/compare/0.11.2...0.11.3) (2026-08-12)


### 不具合の修正

* 時間に幅のあるタイマーでは、最初にスライダーを範囲の中央に合わせるようにしました。 ([#121](https://github.com/cooklang/cooklang-obsidian/issues/121)) ([d8634e1](https://github.com/cooklang/cooklang-obsidian/commit/d8634e1f26511265ddd0c6263db90198c92791a5))

## [0.11.2](https://github.com/cooklang/cooklang-obsidian/compare/0.11.1...0.11.2) (2026-08-11)


### 不具合の修正

* モバイルの WebView との互換性を改善しました。 ([#119](https://github.com/cooklang/cooklang-obsidian/issues/119)) ([65f56a5](https://github.com/cooklang/cooklang-obsidian/commit/65f56a5b88369f6af66e7760c915f65cfb3d1ff9))

## [0.11.1](https://github.com/cooklang/cooklang-obsidian/compare/0.11.0...0.11.1) (2026-08-10)


### 不具合の修正

* タイマーの時間を範囲内で選ぶスライダーを使いやすくしました。 ([#117](https://github.com/cooklang/cooklang-obsidian/issues/117)) ([fcdc9c0](https://github.com/cooklang/cooklang-obsidian/commit/fcdc9c06b9ba73a565bbf1fd89206a14ae1b04bb))

## [0.11.0](https://github.com/cooklang/cooklang-obsidian/compare/0.10.0...0.11.0) (2026-08-10)


### 新機能

* 指定した範囲内でタイマーの時間を選べるようにしました。 ([#114](https://github.com/cooklang/cooklang-obsidian/issues/114)) ([140d162](https://github.com/cooklang/cooklang-obsidian/commit/140d1623af561f0b19c78a58cc161804fd7ca09e))
* プラグインの更新後に更新履歴を表示するようにしました。 ([#115](https://github.com/cooklang/cooklang-obsidian/issues/115)) ([53b331c](https://github.com/cooklang/cooklang-obsidian/commit/53b331c165c586b480066cf5f8d078375adca88d))


### 不具合の修正

* レシピ情報のラベル内で折り返した文字が枠からはみ出す問題を修正しました。 ([#112](https://github.com/cooklang/cooklang-obsidian/issues/112)) ([31d4a94](https://github.com/cooklang/cooklang-obsidian/commit/31d4a948062244acca9b6913ecf2b4ef46d604fa))
* Math.js 内の循環依存に関する警告を抑制しました。 ([#113](https://github.com/cooklang/cooklang-obsidian/issues/113)) ([e14c7bd](https://github.com/cooklang/cooklang-obsidian/commit/e14c7bd16973477ba06c09344189c2bf06f1115d))

## [0.10.0](https://github.com/cooklang/cooklang-obsidian/compare/0.9.4...0.10.0) (2026-08-09)


### 新機能

* Math.js で材料の単位を換算して分量を合算できるようにしました。 ([#110](https://github.com/cooklang/cooklang-obsidian/issues/110)) ([ae99295](https://github.com/cooklang/cooklang-obsidian/commit/ae9929587911bce73f1118bf55543a81a12c4c5e))
* レシピ画面を Svelte 5 に移行しました。 ([#109](https://github.com/cooklang/cooklang-obsidian/issues/109)) ([c14328b](https://github.com/cooklang/cooklang-obsidian/commit/c14328b232f8091ae12f1ad6a27e0e779f06e55f))

## [0.9.4](https://github.com/cooklang/cooklang-obsidian/compare/0.9.3...0.9.4) (2026-08-05)


### 不具合の修正

* タグを付けたコミットから配布ファイルをビルドするようにしました。 ([#107](https://github.com/cooklang/cooklang-obsidian/issues/107)) ([3a90446](https://github.com/cooklang/cooklang-obsidian/commit/3a90446069ebd1a4b0077cec8b5cbd578abdad39))

## [0.9.3](https://github.com/cooklang/cooklang-obsidian/compare/0.9.2...0.9.3) (2026-08-04)


### 不具合の修正

* 手順の文中に分量を表示するようにしました。 ([1101248](https://github.com/cooklang/cooklang-obsidian/commit/1101248c21aea0c413ccab7265bf084c40a1a71c))
* 長い調理器具名を折り返すようにしました。 ([694c4ba](https://github.com/cooklang/cooklang-obsidian/commit/694c4ba2c3f641cd3a9446323df39ea9e3f7cf04))

## [0.9.2](https://github.com/cooklang/cooklang-obsidian/compare/0.9.1...0.9.2) (2026-08-03)


### 不具合の修正

* リリースファイルのアップロード先リポジトリを明示しました。 ([20803c5](https://github.com/cooklang/cooklang-obsidian/commit/20803c56445260a52e3ccbc57053f160e4062a10))

## [0.9.1](https://github.com/cooklang/cooklang-obsidian/compare/0.9.0...0.9.1) (2026-08-03)


### 不具合の修正

* SectionView への移行後に TypeScript のビルドが失敗する問題を修正しました。 ([5cfb17a](https://github.com/cooklang/cooklang-obsidian/commit/5cfb17a28c39dbe2eb2e9cf29973c37751de619a))

## [0.9.0](https://github.com/cooklang/cooklang-obsidian/compare/0.8.1...0.9.0) (2026-08-02)


### 新機能

* 参照先の Markdown レシピを検索できるようにしました。 ([8f14ec1](https://github.com/cooklang/cooklang-obsidian/commit/8f14ec17e1affe72578a47dc8e880c8e8b5f1c64))
* Markdown レシピの参照に対応しました。 ([a8fc3c8](https://github.com/cooklang/cooklang-obsidian/commit/a8fc3c88fb622c358931c2c5bfff410f0666ae9b))


### 不具合の修正

* Cooklang モードで注記の色分けが行末で終わるようにしました。 ([47f52a6](https://github.com/cooklang/cooklang-obsidian/commit/47f52a6ee2a63de3f17d133f072e0e09610d0ed5))
* 連続する注記の改行を保持するようにしました。 ([19b870d](https://github.com/cooklang/cooklang-obsidian/commit/19b870ddb3e8b8b4c2028047be1d093c16a9ad49))
* Markdown レシピから「戻る」で元のノートに戻れるようにしました。 ([bef9aa6](https://github.com/cooklang/cooklang-obsidian/commit/bef9aa629c2a18c75ad5a69a9c4b4aca5c2b86ed))
* Markdown レシピから「戻る」で元のノートに戻れるようにしました。 ([7eb21fd](https://github.com/cooklang/cooklang-obsidian/commit/7eb21fda0eb3b71f578e7ba5c9b41638bd1278a9))
* 文中の Cooklang の注記を記載順に表示するようにしました。 ([699f20e](https://github.com/cooklang/cooklang-obsidian/commit/699f20e5c3d18ad0943d2f29e0805ca4e2f5cba7))
* 文中の Cooklang の注記を記載順に表示するようにしました。 ([e134c2f](https://github.com/cooklang/cooklang-obsidian/commit/e134c2f94efb55b44329fd33fe5806e24a861c83))
* Cooklang の注記内の改行を保持するようにしました。 ([7491efe](https://github.com/cooklang/cooklang-obsidian/commit/7491efea7aa587d389569feb78a879efa900e340))
* 注記ブロックの改行を保持するようにしました。 ([83d4290](https://github.com/cooklang/cooklang-obsidian/commit/83d42907f6db49eb118f8393fb751736f7fd1ecb))
* 注記の色分けが行末で終わるようにしました。 ([261a0f1](https://github.com/cooklang/cooklang-obsidian/commit/261a0f1dbd7758f3d0853aace2247433020d7b4e))
* セクションの注記で、繰り返し書かれた注記記号を取り除くようにしました。 ([51d51dd](https://github.com/cooklang/cooklang-obsidian/commit/51d51ddc082f234ce383e3d4ba8a8ca558f12697))

## [0.8.1](https://github.com/cooklang/cooklang-obsidian/compare/0.8.0...0.8.1) (2026-06-29)


### 不具合の修正

* 人数変更時の倍率と選択できる人数を修正しました。 ([#83](https://github.com/cooklang/cooklang-obsidian/issues/83)) ([405d72c](https://github.com/cooklang/cooklang-obsidian/commit/405d72c5882c6f39afd03643dcdce1a5bd9c2efe))
* 人数変更時の倍率と選択できる人数を修正しました。 ([#83](https://github.com/cooklang/cooklang-obsidian/issues/83)) ([61b0227](https://github.com/cooklang/cooklang-obsidian/commit/61b022709fa09b60220a3b449573417072876ce1))
* cookcli に合わせ、手順画像の番号を 1 から始めるようにしました。 ([dbcb806](https://github.com/cooklang/cooklang-obsidian/commit/dbcb8063ff902d6105c4a0198ee33d3f59e4c878)) 解決した課題 [#80](https://github.com/cooklang/cooklang-obsidian/issues/80)

## 0.8.0

### 追加
- Markdown ノート内の ` ```cook ` と ` ```cooklang ` のコードブロックを、閲覧モードで材料一覧と番号付きの手順を含むコンパクトな読み取り専用レシピとして表示できるようにしました (#73)。
- **セクションごとに材料をまとめる** 設定を追加しました。既定ではオフです。`= セクション名` の見出しがあるレシピで有効にすると、見出しごとに材料を一覧にして分量を合算します (#69)。

### 修正
- プレビューで動作中のタイマーを再度クリックしても、カウントダウンが重複して表示が乱れないようにしました (#74)。
- 材料・調理器具・タイマーの名前にウムラウトやアクセント記号を含む場合も、エディタで名前全体を色分けするようにしました（例 `@Möhre`、`#Schäler`）(#29)。

## 0.7.1

### 追加
- 同じ材料が何度も出てくる場合、材料一覧では 1 行にまとめ、単位が同じ分量を合算するようにしました。単位が異なる分量は併記し、範囲や文字で書かれた分量はそのまま表示します。
- 材料一覧と手順の両方で、レシピ参照（`@./Components/Beans` など）から参照先の `.cook` ファイルを開けるようにしました。参照先が見つからない場合は文字だけを表示します。

## 0.7.0

### 追加
- レシピのプレビューを 1 ページにまとめました。冒頭にはメイン画像とレシピ情報（時間、人数、難易度、出典、タグ）を表示します。画面に固定した人数調整バーで人数を変えると分量がすぐに更新されます。材料と手順の 2 列表示、Cooklang のセクションと注記、手順ごとの画像、タップによる現在の手順の記録にも対応しました。Obsidian の CSS 変数を使い、選択したテーマに合わせて表示します。
- CookCLI と同様に、材料を一つの一覧にまとめました。重複する材料をまとめて分量を合算し、分数や複数の単位にも対応しました。
- **既定の表示モード**（ソースまたはプレビュー）、**人数の変更**、**2列表示**、**手順の進捗管理**、**人数の単位** の設定を追加しました。

### 変更
- パーサーを `@cooklang/cooklang-ts` の一時的なプレビュー版から公開パッケージ `@cooklang/cooklang` に切り替え、ビルドとリリースを再現できるようにしました。

## 0.6.3

### 修正
- モバイルで `.cook` ファイルを開くと、以降すべての `.md` ファイルが Cooklang レシピとして表示される問題を修正しました (#62)。

## 0.6.2

## 0.6.1

### 修正
- マニフェストの名前を修正しました。

## 0.6.0

### 追加
- フロントマターに `recipe: true` を持つ `.md` ファイルに対応しました。
- `.md` ファイルをレシピとして開く項目を右クリックメニューに追加しました。
- 追加済みの材料にチェックを付けられるようにしました。
