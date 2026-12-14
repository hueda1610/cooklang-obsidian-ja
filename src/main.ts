import {
  Plugin,
  WorkspaceLeaf,
  addIcon,
  TAbstractFile,
  TFile,
  TFolder,
  Menu,
  MarkdownView,
  MarkdownPostProcessorContext,
  Notice,
  TextFileView,
  parseYaml,
  stringifyYaml,
} from 'obsidian';
import { CookView } from './cookView'
import { CookSettingsTab } from './settings';
import { loadSettings, type CooklangSettings } from './utils/cooklangSettings';
import { AlarmCoordinator } from './services/AlarmCoordinator';
import alarmMp3 from './alarm.mp3';
import { ObsidianRecipeHost } from './ui/ObsidianRecipeHost';
import changelog from '../CHANGELOG.md';
import { ChangelogModal } from './ui/ChangelogModal';
import { releaseNotesForUpdate } from './utils/releaseNotes';
import { isRecipeFile, newRecipeContent, recipeFormat, recipeConversionPath, RecipeConversionError, type RecipeFormat } from './utils/recipeFiles';
import { RecipeViewRouter } from './services/RecipeViewRouter';
import { convertRecipe, synchronizeRecipeBuffers } from './services/RecipeConversion';
import { RecipeFormatModal } from './ui/RecipeFormatModal';
import { RecipeEmbedChild } from './ui/RecipeEmbedChild';
import { wholeRecipeEmbedRoot, WholeRecipeEmbedRegistry } from './utils/wholeRecipeEmbeds';
import { nativeCookEditor } from './mode/cook/nativeEditor';
import { isRecipeSource } from './utils/recipeSource';
import { RecipeSessions, type RecipeSession } from './services/RecipeSessions';
import { TimerService } from './services/TimerService';
import timerMp3 from './timer.mp3';
import type { RecipeReferenceScaleRequest } from './utils/scaling';
import { createUiInstanceId } from './ui/instanceIds';

export default class CookPlugin extends Plugin {

  settings!: CooklangSettings;
  recipeHost!: ObsidianRecipeHost;
  private alarms!: AlarmCoordinator;
  private router!: RecipeViewRouter<WorkspaceLeaf>;
  private conversions = new Set<TFile>();
  private renderChildren = new Set<RecipeEmbedChild>();
  private disposed = false;
  private sessions!: RecipeSessions<WorkspaceLeaf, RecipeSession>;
  private routeTimeout: number | null = null;
  private routingReady = false;

  private routeLeaves = (): void => {
    if (this.disposed || !this.routingReady || this.routeTimeout !== null) return;
    // CodeMirror の更新中やビューの破棄中に、同期的にタブを切り替えない。
    this.routeTimeout = window.setTimeout(() => {
      this.routeTimeout = null;
      if (this.disposed) return;
      const leaves = new Map<WorkspaceLeaf, string>();
      this.app.workspace.iterateAllLeaves(leaf => {
        const path = leaf.view instanceof TextFileView ? leaf.view.file?.path : leaf.getViewState().state?.file;
        leaves.set(leaf, typeof path === 'string' ? path : '');
        void this.router.route(leaf);
      });
      this.sessions.reconcile(leaves);
    }, 0);
  };

  async onload() {
    super.onload();
    this.register(() => { this.disposed = true; });
    const storedData = await this.loadData();
    const isFirstInstall = storedData == null;
    this.settings = loadSettings(storedData);
    this.alarms = new AlarmCoordinator(this.settings.timersRing, alarmMp3);
    this.register(() => this.alarms.dispose());
    this.sessions = new RecipeSessions(() => {
      const timers = new TimerService(this.settings, { tickSoundUrl: timerMp3, tickVolume: 0.3 }, this.alarms);
      const checkedIngredients = new Set<string>();
      return { instanceId: createUiInstanceId('cook-session'), scale: 1, currentStep: -1, checkedIngredients, pendingReferenceScale: null, timers,
        dispose: () => { timers.dispose(); checkedIngredients.clear(); } };
    });
    this.register(() => {
      this.sessions.dispose();
      if (this.routeTimeout !== null) window.clearTimeout(this.routeTimeout);
    });

    // レシピ用のアイコンを登録する。
    this.addDocumentIcon("cook");

    // ビューと拡張子を登録する。
    this.registerView("cook", this.cookViewCreator);
    this.registerExtensions(["cook"], "markdown");
    this.registerEditorExtension(nativeCookEditor(this.routeLeaves, () => this.settings.ingredientUnits));

    // Markdown ノート内の cook / cooklang コードブロックを読み取り専用で埋め込む（#73）。
    this.recipeHost = new ObsidianRecipeHost(this.app, (leaf, reference) => {
      const file = this.app.vault.getAbstractFileByPath(reference.targetPath);
      if (file instanceof TFile) void this.openAsRecipe(leaf, file, reference.scaleRequest);
    });
    this.register(() => {
      for (const child of this.renderChildren) child.unload();
      this.renderChildren.clear();
    });

    const renderRecipeBlock = async (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext): Promise<void> => {
      el.empty();
      const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      const child = new RecipeEmbedChild(el, el, this.app, file instanceof TFile ? file : null,
        () => this.settings, this.recipeHost, source, () => this.renderChildren.delete(child));
      this.renderChildren.add(child);
      ctx.addChild(child);
      await child.refresh();
    };
    this.registerMarkdownCodeBlockProcessor('cook', renderRecipeBlock);
    this.registerMarkdownCodeBlockProcessor('cooklang', renderRecipeBlock);

    const embeds = new WholeRecipeEmbedRegistry();
    this.registerMarkdownPostProcessor(async (el, ctx) => {
      const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      if (!(file instanceof TFile) || file.extension !== 'md'
          || !isRecipeFile(file.path, ctx.frontmatter ?? this.app.metadataCache.getFileCache(file)?.frontmatter)) return;
      const root = await wholeRecipeEmbedRoot(el);
      if (!root || this.disposed) return;
      const target = el.ownerDocument.createElement('div');
      target.className = 'cook-whole-recipe';
      const cleanup = () => {
        root.classList.remove('cook-recipe-note-embed');
        target.remove();
      };
      if (!embeds.claim(root, cleanup)) return;
      root.classList.add('cook-recipe-note-embed');
      root.appendChild(target);
      const child = new RecipeEmbedChild(el, target, this.app, file, () => this.settings,
        this.recipeHost, undefined, () => {
          embeds.release(root, cleanup);
          this.renderChildren.delete(child);
        });
      this.renderChildren.add(child);
      ctx.addChild(child);
      await child.refresh();
    });

    this.router = new RecipeViewRouter(
      (path, leaf) => {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) return false;
        if (leaf.view instanceof MarkdownView && leaf.view.file === file) {
          // file-open の直後はファイル名だけが確定し、本文が未読のことがある。
          // 空文字列は読み込み済みなので、空の .cook でも既定表示を適用する。
          if (leaf.view.data == null) return undefined;
          return isRecipeFile(path) || isRecipeSource(path, leaf.view.editor.getValue(), parseYaml);
        }
        if (isRecipeFile(path)) return true;
        const cache = this.app.metadataCache.getFileCache(file);
        return cache ? isRecipeFile(path, cache.frontmatter) : undefined;
      },
      async (leaf, type, path, isCurrent) => {
        if (leaf.view instanceof TextFileView) await leaf.view.save();
        // 保存を待つ間に別のノートへ移動している場合がある。
        if (!isCurrent()) return;
        await this.sessions.preserve(leaf, () => leaf.setViewState({ type,
          state: { file: path, mode: type === 'cook' ? 'preview' : 'source', source: true, sync: true } }));
        this.routeLeaves();
      },
      error => this.reportError('レシピを開けませんでした。', error),
      () => this.settings.defaultView,
    );
    this.register(() => this.router.dispose());
    const routeLeaves = this.routeLeaves;
    this.registerEvent(this.app.workspace.on('active-leaf-change', routeLeaves));
    this.registerEvent(this.app.workspace.on('file-open', routeLeaves));
    this.registerEvent(this.app.workspace.on('layout-change', routeLeaves));
    this.registerEvent(this.app.metadataCache.on('changed', routeLeaves));
    this.registerEvent(this.app.vault.on('rename', (file, oldPath) => {
      this.sessions.rename(oldPath, file.path);
      this.app.workspace.iterateAllLeaves(leaf => this.router.rename(leaf, oldPath, file.path));
      this.app.workspace.updateOptions();
      routeLeaves();
    }));
    this.registerEvent(this.app.vault.on('delete', file => this.sessions.delete(file.path)));
    this.app.workspace.onLayoutReady(() => {
      if (this.disposed) return;
      // 既定の表示モードは新たに開くときだけ適用し、復元した編集タブを維持する。
      this.app.workspace.iterateAllLeaves(leaf => {
        const state = leaf.getViewState();
        if (state.type === 'markdown' && state.state?.mode === 'source' && typeof state.state.file === 'string') {
          this.router.editAsMarkdown(leaf, state.state.file);
        }
      });
      this.routingReady = true;
      routeLeaves();
    });

    this.addSettingTab(new CookSettingsTab(this.app, this));

    // ファイルエクスプローラーのメニューを登録する。
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu: Menu, file: TAbstractFile) => {
        if (file instanceof TFolder) {
          // フォルダーに新規レシピの作成項目を加える。
          menu.addItem((item) => {
            item
              .setTitle('新規レシピを作成')
              .setIcon('document-cook')
              .setSection('action-primary')
              .onClick(async () => {
                await this.createRecipe(false, file.path);
              });
          });
        }

        if (file instanceof TFile && (file.extension === 'md' || file.extension === 'cook')) {
          menu.addItem(item => item
            .setTitle('レシピとして開く')
            .setIcon('document-cook')
            .onClick(() => this.openAsRecipe(this.app.workspace.getLeaf(), file)));
        }
      })
    );

    this.registerEvent(this.app.workspace.on('editor-menu', (menu, _editor, view) => {
      const file = view.file;
      if (file && (file.extension === 'md' || file.extension === 'cook')) {
        menu.addItem(item => item
          .setTitle('レシピとして開く')
          .setIcon('document-cook')
          .onClick(() => {
            const leaf = view instanceof MarkdownView ? view.leaf : this.app.workspace.activeLeaf;
            if (leaf) void this.openAsRecipe(leaf, file);
          }));
      }
    }));

    // レシピの作成、変換、書き出し、表示切り替えのコマンドを登録する。

    this.addCommand({
      id: "create-cook",
      name: "新規レシピを作成",
      callback: () => this.createRecipe(false)
    })

    this.addCommand({
      id: "create-cook-new-pane",
      name: "新しいペインにレシピを作成",
      callback: () => this.createRecipe(true)
    })

    this.addCommand({
      id: 'convert-recipe-extension',
      name: 'レシピのファイル形式を変換',
      checkCallback: checking => {
        const file = this.app.workspace.getActiveFile();
        const leaf = this.app.workspace.activeLeaf;
        if (!file || !leaf) return false;
        const format = recipeFormat(file.path);
        if (!format || !((leaf.view instanceof MarkdownView
            ? isRecipeSource(file.path, leaf.view.editor.getValue(), parseYaml)
            : isRecipeFile(file.path, this.app.metadataCache.getFileCache(file)?.frontmatter))
            || leaf.view instanceof CookView)) return false;
        if (!checking) new RecipeFormatModal(this.app, format, target => {
          void this.convertFile(file, leaf, target);
        }).open();
        return true;
      },
    });

    for (const [id, name, run] of [
      ['export-recipe-pdf', 'レシピをPDFに書き出す', (view: CookView) => view.exportPdf()],
      ['edit-as-markdown', 'レシピのソースを編集', (view: CookView) => this.editAsMarkdown(view.leaf)],
    ] as const) this.addCommand({
      id, name,
      checkCallback: checking => {
        const leaf = this.app.workspace.activeLeaf;
        if (!leaf || !(leaf.view instanceof CookView) || !leaf.view.file) return false;
        if (!checking) void run(leaf.view);
        return true;
      },
    });

    this.addCommand({
      id: "toggle-preview-recipe",
      name: "レシピのプレビューを切り替える",
      checkCallback: checking => {
        const leaf = this.app.workspace.activeLeaf;
        if (!leaf) return false;
        const view = leaf.view;
        if (view instanceof CookView) {
          if (!checking) void this.editAsMarkdown(leaf);
          return true;
        }
        if (!(view instanceof MarkdownView) || !view.file
            || !isRecipeSource(view.file.path, view.editor.getValue(), parseYaml)) return false;
        if (!checking) void this.openAsRecipe(leaf, view.file);
        return true;
      },
    });

    this.addCommand({
      id: "open-as-recipe",
      name: "現在のファイルをレシピとして開く",
      checkCallback: (checking: boolean) => {
        const file = this.app.workspace.getActiveFile();
        const leaf = this.app.workspace.activeLeaf;
        
        if (!file || !leaf || (file.extension !== 'md' && file.extension !== 'cook')) return false;
        
        // Markdown ビューの場合だけ表示する。
        if (checking) return leaf.view.getViewType() === 'markdown';
        
        void this.openAsRecipe(leaf, file);
        return true;
      }
    });

    await this.showReleaseNotesAfterUpdate(isFirstInstall);
  }

  private reportError(message: string, error: unknown): void {
    console.error(message, error);
    new Notice(error instanceof RecipeConversionError ? message + error.message : message);
  }

  private async openAsRecipe(leaf: WorkspaceLeaf, file: TFile, referenceScale: RecipeReferenceScaleRequest | null = null): Promise<void> {
    const view = leaf.view;
    const originalFile = view instanceof TextFileView ? view.file : null;
    try {
      if (view instanceof TextFileView) await view.save();
      if (this.disposed || leaf.view !== view || (view instanceof TextFileView && view.file !== originalFile)) return;
      this.router.openAsRecipe(leaf);
      await this.sessions.preserve(leaf, () => leaf.setViewState({ type: 'cook',
        state: { file: file.path, mode: 'preview', referenceScale, sync: view instanceof TextFileView && view.file === file } }));
    } catch (error) {
      this.reportError('レシピを開けませんでした。', error);
    } finally {
      this.routeLeaves();
    }
  }

  private editAsMarkdown = async (leaf: WorkspaceLeaf): Promise<void> => {
    const view = leaf.view;
    if (!(view instanceof CookView) || !view.file) return;
    const file = view.file;
    try {
      await view.save();
      if (this.disposed || leaf.view !== view || view.file !== file) return;
      this.router.editAsMarkdown(leaf, file.path);
      await this.sessions.preserve(leaf, () => leaf.setViewState({ type: 'markdown',
        state: { file: file.path, mode: 'source', source: true, sync: true } }));
    } catch (error) {
      this.router.openAsRecipe(leaf);
      this.reportError('レシピのソースを編集できませんでした。', error);
    } finally {
      this.routeLeaves();
    }
  };

  private async convertFile(file: TFile, leaf: WorkspaceLeaf, target: RecipeFormat): Promise<void> {
    if (this.conversions.has(file)) return;
    const originalPath = file.path;
    this.conversions.add(file);
    this.router.suspend(originalPath);
    // renameFile の完了前に名前変更イベントが発生するため、変更前後の両方のパスを一時停止する。
    const destination = recipeConversionPath(originalPath, target);
    this.router.suspend(destination);
    const openViews = (): TextFileView[] => {
      const views: TextFileView[] = [];
      this.app.workspace.iterateAllLeaves(openLeaf => {
        if (openLeaf.view instanceof TextFileView && openLeaf.view.file === file) views.push(openLeaf.view);
      });
      return views;
    };
    try {
      await convertRecipe({
        path: () => file.path,
        exists: path => this.app.vault.getAbstractFileByPath(path) !== null,
        save: async () => {
          const views = openViews();
          const contents = new Set(views.map(view => view.getViewData()));
          if (contents.size > 1) throw new RecipeConversionError('開いているエディタの内容が一致しません。変更を保存してから変換してください。');
          for (const view of views) await view.save();
        },
        read: () => this.app.vault.read(file),
        process: async update => {
          await this.app.vault.process(file, current => {
            if (openViews().some(view => view.getViewData() !== current)) {
              throw new RecipeConversionError('変換中にエディタの内容が変わりました。変更を保存してからやり直してください。');
            }
            return update(current);
          });
        },
        synchronize: (previous, next) => synchronizeRecipeBuffers(openViews().map(view => ({
          read: () => view.file === file ? view.getViewData() : next,
          replace: content => view.setViewData(content, false),
        })), previous, next),
        rename: path => this.app.fileManager.renameFile(file, path),
        // 空文字の追記で更新日時だけ進め、他の編集を上書きせずに Obsidian に変更を通知する。
        refreshMetadata: () => this.app.vault.append(file, '', {
          mtime: Math.max(Date.now(), file.stat.mtime + 1),
        }),
      }, target, { parse: parseYaml, stringify: stringifyYaml });
      const currentPath = leaf.getViewState().state?.file;
      if (currentPath === originalPath || currentPath === file.path) await this.openAsRecipe(leaf, file);
      new Notice(`レシピを「${file.path}」に変換しました。`);
    } catch (error) {
      this.reportError(`変換できませんでした。レシピは「${file.path}」にあります。`, error);
    } finally {
      this.conversions.delete(file);
      this.router.resume(originalPath);
      this.router.resume(destination);
      this.app.workspace.iterateAllLeaves(openLeaf => { void this.router.route(openLeaf); });
    }
  }

  private async showReleaseNotesAfterUpdate(isFirstInstall: boolean): Promise<void> {
    const currentVersion = this.manifest.version;
    const previousVersion = this.settings.lastSeenVersion;

    if (previousVersion === currentVersion) return;

    this.settings.lastSeenVersion = currentVersion;
    try {
      await this.saveData(this.settings);
    } catch (error) {
      console.error('Cooklang の更新履歴を確認したバージョンを保存できませんでした。', error);
    }

    const notes = releaseNotesForUpdate(
      changelog,
      currentVersion,
      previousVersion,
      isFirstInstall,
    );
    if (!notes) return;

    this.app.workspace.onLayoutReady(() => {
      new ChangelogModal(
        this.app,
        this.manifest.name,
        currentVersion,
        notes,
      ).open();
    });
  }

  private async createRecipe(newPane: boolean, folderPath?: string): Promise<void> {
    try {
      const file = await this.cookFileCreator(folderPath);
      await this.app.workspace.getLeaf(newPane).openFile(file);
    } catch (error) {
      this.reportError('新しいレシピの作成または表示に失敗しました。', error);
    }
  }

  cookFileCreator = async (folderPath?: string) => {
    // 既定の作成先は保管庫の直下。
    let newFileFolderPath = '';

    // フォルダーの指定がなければ、現在のファイルと同じフォルダーに作成する。
    if (folderPath) {
      newFileFolderPath = folderPath;
    } else {
      const activeFile = this.app.workspace.getActiveFile();
      if (activeFile && activeFile.parent) {
        newFileFolderPath = activeFile.parent.path;
      }
    }

    // 保管庫の直下を除き、フォルダーの末尾にスラッシュを付ける。
    if (newFileFolderPath === '/') newFileFolderPath = '';
    if (newFileFolderPath && !newFileFolderPath.endsWith('/')) newFileFolderPath += '/';

    const originalPath = newFileFolderPath;
    const format = this.settings.defaultRecipeFormat;
    newFileFolderPath = `${newFileFolderPath}無題.${format}`;
    let i = 0;
    while(this.app.vault.getAbstractFileByPath(newFileFolderPath)) {
      newFileFolderPath = `${originalPath}無題 ${++i}.${format}`;
    }
    const newFile = await this.app.vault.create(newFileFolderPath, newRecipeContent(format, this.settings.recipeTemplate));
    return newFile;
  }

  // プレビュー用のビューを作成する。
  cookViewCreator = (leaf: WorkspaceLeaf) => {
    return new CookView(leaf, this.settings, path => this.sessions.acquire(leaf, path),
      this.editAsMarkdown, this.recipeHost);
  }

  reloadCookViews() {
    this.alarms.setEnabled(this.settings.timersRing);
    for (const child of this.renderChildren) void child.refresh();
    this.app.workspace.getLeavesOfType('cook').forEach(leaf => {
      if(leaf.view instanceof CookView) {
        leaf.view.updateSettings(this.settings);
      }
    });
  }

  // レシピファイルのアイコンを登録する。
  addDocumentIcon = (extension: string) => {
    addIcon(`document-${extension}`, `
    <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M30 48C39.9411 48 48 39.9411 48 30H12C12 39.9411 20.0589 48 30 48Z" fill="currentColor"/>
    <circle cx="18" cy="18" r="4" fill="currentColor"/>
    <circle cx="42" cy="18" r="4" fill="currentColor"/>
    <circle cx="30" cy="16" r="4" fill="currentColor"/>
    </svg>
    `);
  }
}
