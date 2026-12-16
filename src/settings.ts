import { App, ButtonComponent, Modal, Notice, Plugin, PluginSettingTab, Setting, TextAreaComponent, type DropdownComponent, type TextComponent } from 'obsidian';
import { createUiInstanceId } from './ui/instanceIds';
import type { CooklangSettings } from './utils/cooklangSettings';
import { RECIPE_FORMATS, type RecipeFormat } from './utils/recipeFiles';
import { defaultUnits, parseIngredientUnits } from './utils/japaneseQuantities';
import { conventionFields, isValidServings, parseTemplateTags, type RecipeTemplate } from './utils/recipeTemplate';
import { DEFAULT_HOURS_LABELS, DEFAULT_MINUTES_LABELS, DEFAULT_SECONDS_LABELS } from './utils/timeFormatters';

export { CooklangSettings } from './utils/cooklangSettings';

declare class CookPlugin extends Plugin {
  settings: CooklangSettings;
  reloadCookViews(): void;
}

type ToggleKey = {
  [K in keyof CooklangSettings]-?: CooklangSettings[K] extends boolean ? K : never
}[keyof CooklangSettings];

type LabelKey = Extract<keyof CooklangSettings, `${string}Label`>;

export class CookSettingsTab extends PluginSettingTab {
  constructor(app: App, private plugin: CookPlugin) {
    super(app, plugin);
  }

  private saving?: Promise<boolean>;
  private saveQueued = false;

  private save(refresh = false): Promise<boolean> {
    // すべての設定を同じファイルに保存する。書き込み中の変更は次の1回にまとめる。
    if (!this.saving || !this.saveQueued) {
      this.saveQueued = true;
      this.saving = (this.saving ?? Promise.resolve()).then(async () => {
        this.saveQueued = false;
        try {
          await this.plugin.saveData(this.plugin.settings);
          return true;
        } catch (error) {
          console.error('レシピの設定を保存できませんでした。', error);
          new Notice('レシピの設定を保存できませんでした。保管庫に書き込めるか確認してください。');
          return false;
        }
      });
    }
    if (refresh) this.plugin.reloadCookViews();
    return this.saving;
  }

  private displayIngredientUnits(): void {
    const { settings } = this.plugin;
    const row = new Setting(this.containerEl)
      .setClass('cook-unit-setting')
      .setName('材料の単位')
      .setDesc('カンマ・読点・改行・空白で区切ってください。変更は自動保存されます。% で指定した単位は常に使えます。');
    const area = new TextAreaComponent(row.controlEl);
    area.inputEl.setAttribute('aria-label', '材料の単位');
    area.inputEl.rows = 4;
    area.setPlaceholder('例　g、個、粒').setValue(settings.ingredientUnits);
    const feedback = row.controlEl.createDiv({ cls: 'cook-unit-feedback' });
    const status = feedback.createDiv({ attr: { role: 'status' } });
    const warning = feedback.createDiv({ cls: 'cook-unit-warning' });
    warning.id = createUiInstanceId('cook-unit-warning');
    area.inputEl.setAttribute('aria-describedby', warning.id);

    const reset = new ButtonComponent(row.controlEl);
    let revision = 0;
    const update = async (value: string, saving?: Promise<boolean>) => {
      const current = ++revision;
      const { units, invalid } = parseIngredientUnits(value);
      reset.setDisabled(value === defaultUnits);
      area.inputEl.setAttribute('aria-invalid', String(invalid.length > 0));
      warning.setText(invalid.length
        ? `「${invalid.join('」「')}」は計算に使えません。単位には文字だけを入力してください。` : '');
      const count = `有効な単位 ${units.length}件`;
      status.setText(saving ? `保存中…　${count}` : count);
      if (!saving) return;
      const saved = await saving;
      if (current === revision) status.setText(`${saved ? '保存済み' : '保存に失敗しました'}　${count}`);
    };
    const change = (value: string) => {
      settings.ingredientUnits = value;
      return update(value, this.save(true));
    };
    area.onChange(change);
    reset.setButtonText('既定に戻す').onClick(() => {
      const dialog = new Modal(this.app);
      dialog.setTitle('材料の単位を既定に戻しますか？');
      dialog.contentEl.createEl('p', {
        text: '独自に追加した単位は一覧から削除され、外した既定の単位は元に戻ります。レシピの原文は変わりません。',
      });
      const buttons = dialog.contentEl.createDiv({ cls: 'modal-button-container' });
      const cancel = new ButtonComponent(buttons).setButtonText('キャンセル').onClick(() => dialog.close());
      new ButtonComponent(buttons).setButtonText('既定に戻す').setWarning().onClick(() => {
        dialog.close();
        area.setValue(defaultUnits);
        return change(defaultUnits);
      });
      dialog.open();
      try {
        cancel.buttonEl.focus({ preventScroll: true });
      } catch {
        cancel.buttonEl.focus();
      }
    });
    void update(settings.ingredientUnits, this.saving);
  }

  private displayTemplate(): void {
    const { containerEl } = this;
    const template = this.plugin.settings.recipeTemplate;
    new Setting(containerEl).setName('新規レシピのプロパティ').setHeading();
    new Setting(containerEl)
      .setName('レシピの識別子（recipe: true）')
      .setDesc('.md と .cook.md には必ず追加します。以下の項目はオンにしたものだけを全形式の新規レシピに追加します。');

    const property = (key: keyof RecipeTemplate, label: string, description: string) => {
      const field = template[key];
      const row = new Setting(containerEl)
        .setClass('cook-template-setting')
        .setName(`${label}（${key}）`)
        .setDesc(description);
      let editor: TextComponent | DropdownComponent;
      const valueLabel = `${label}の初期値`;
      if (key === 'done') {
        row.addDropdown(dropdown => {
          editor = dropdown;
          dropdown.selectEl.setAttribute('aria-label', valueLabel);
          dropdown.addOption('false', '未完了').addOption('true', '完了')
            .setValue(String(template.done.value))
            .setDisabled(!field.enabled)
            .onChange(value => {
              template.done.value = value === 'true';
              return this.save();
            });
        });
      } else {
        row.addText(text => {
          editor = text;
          text.inputEl.setAttribute('aria-label', valueLabel);
          if (key === 'servings') text.inputEl.inputMode = 'numeric';
          const current = template[key].value;
          text.setValue(Array.isArray(current) ? current.join(', ') : String(current ?? ''))
            .setPlaceholder('空欄')
            .setDisabled(!field.enabled)
            .onChange(value => {
              if (key === 'servings') {
                const input = value.trim();
                const count = Number(input);
                if (input && (!/^\d+$/.test(input) || !isValidServings(count))) {
                  text.inputEl.setAttribute('aria-invalid', 'true');
                  row.setDesc('空欄にするか、1〜1000の整数を入力してください。直前の有効な値を保持しています。');
                  return;
                }
                text.inputEl.removeAttribute('aria-invalid');
                row.setDesc(description);
                template.servings.value = input ? count : null;
              } else if (key === 'tags') {
                template.tags.value = parseTemplateTags(value);
              } else {
                template[key].value = value;
              }
              return this.save();
            });
        });
      }
      row.addToggle(toggle => {
        toggle.toggleEl.setAttribute('aria-label', `${label}を新規レシピに追加`);
        toggle.toggleEl.createSpan({ cls: 'cook-template-thumb', attr: { 'aria-hidden': 'true' } });
        toggle.setValue(field.enabled).onChange(enabled => {
          field.enabled = enabled;
          editor.setDisabled(!enabled);
          return this.save();
        });
      });
    };
    property('title', 'タイトル', 'レシピの名前です。空欄のときはプレビューにファイル名を表示します。');
    property('servings', '人数', '空欄または1〜1000の整数を指定します。');
    property('tags', 'タグ', '複数のタグはカンマまたは読点で区切ります。');
    property('image', '画像', '画像のURLを指定します。画像を表示するときに外部サイトへ接続します。');
    property('done', '完了状態', '完了または未完了を選びます。');
    const hints: Partial<Record<keyof RecipeTemplate, string>> = {
      yield: '例 500%ml、350%g', diet: '複数の項目は読点で区切ります。',
      locale: '例 ja_JP', source: '書籍名やURLを指定します。',
      time: '例 1h30m', 'prep time': '例 15min', 'cook time': '例 30min',
    };
    for (const key of Object.keys(conventionFields) as (keyof typeof conventionFields)[]) {
      property(key, conventionFields[key], hints[key] ?? '新しいレシピに入れる文字列です。');
    }
  }

  display(): void {
    const { containerEl } = this;
    const { settings } = this.plugin;
    containerEl.empty();

    new Setting(containerEl)
      .setName('新規レシピのファイル形式')
      .setDesc('Markdown 形式では Obsidian のプロパティ、検索、ノートの埋め込みが使えます。既存ファイルは変更しません。')
      .addDropdown(dropdown => {
        dropdown.selectEl.setAttribute('aria-label', '新規レシピのファイル形式');
        dropdown
          .addOption('md', '.md（recipe: true）')
          .addOption('cook.md', '.cook.md（recipe: true）')
          .addOption('cook', '.cook')
          .setValue(settings.defaultRecipeFormat)
          .onChange(value => {
            if (!RECIPE_FORMATS.includes(value as RecipeFormat)) return;
            settings.defaultRecipeFormat = value as RecipeFormat;
            return this.save();
          });
      });

    this.displayIngredientUnits();
    this.displayTemplate();

    new Setting(containerEl).setName('PDFの書き出し').setHeading();
    const paths = this.app.vault.getFiles().map(file => file.path)
      .filter(path => /\.(ttf|otf)$/i.test(path)).sort((a, b) => a.localeCompare(b));
    const fontPicker = (key: 'pdfFontPath' | 'pdfBoldFontPath', name: string, fallback: string, desc: string) =>
      new Setting(containerEl).setName(name).setDesc(desc).addDropdown(dropdown => {
        dropdown.selectEl.setAttribute('aria-label', name);
        const selected = settings[key] ?? '';
        dropdown.addOption('', fallback);
        for (const path of paths) dropdown.addOption(path, path);
        if (selected && !paths.includes(selected)) dropdown.addOption(selected, selected + '（利用不可）');
        dropdown.setValue(selected).onChange(value => {
          settings[key] = value;
          boldPicker.setDisabled(!settings.pdfFontPath);
          return this.save();
        });
      });
    fontPicker('pdfFontPath', 'PDFのフォント', 'Helvetica（内蔵）',
      '日本語対応の .ttf または .otf を保管庫にコピーし、設定を開き直してください。未指定の場合や字形がない場合は日本語の行を端末のフォントで画像化します。文字が□になる場合は日本語対応フォントを指定してください。');
    const boldPicker = fontPicker('pdfBoldFontPath', 'PDFの太字フォント', '通常のフォントと同じ',
      'PDFの見出しなどに使う太字のフォントを選びます。').setDisabled(!settings.pdfFontPath);

    new Setting(containerEl).setName('プレビュー').setHeading();
    new Setting(containerEl)
      .setName('既定の表示モード')
      .setDesc('レシピを新しいタブで開いたときの表示を選びます。')
      .addDropdown(dropdown => {
        dropdown.selectEl.setAttribute('aria-label', '既定の表示モード');
        dropdown
          .addOption('source', 'ソース（編集）')
          .addOption('preview', 'プレビュー')
          .setValue(settings.defaultView)
          .onChange(value => {
            settings.defaultView = value === 'preview' ? 'preview' : 'source';
            return this.save();
          });
      });

    const option = (key: ToggleKey, name: string, desc: string) =>
      new Setting(containerEl).setName(name).setDesc(desc).addToggle(toggle => {
        toggle.toggleEl.setAttribute('aria-label', name);
        toggle.setValue(settings[key]).onChange(value => {
          settings[key] = value;
          return this.save(true);
        });
      });
    option('showImages', '画像を表示', 'レシピの完成写真と手順ごとの画像を表示します。');
    option('showIngredientList', '材料一覧を表示', 'レシピの冒頭に材料を一覧表示します。');
    option('groupIngredientsBySection', 'セクションごとに材料をまとめる', '「= 見出し」のあるレシピで、セクション別に材料を表示します。');
    option('highlightIngredientCookware', '材料と調理器具を強調表示', '作り方の中で材料と調理器具を色分けします。');
    option('showServingsScaler', '人数の変更', '人数と分量を変更する＋と−のボタンを表示します。');
    option('twoColumnLayout', '2列表示', '広い画面では材料と作り方を横に並べ、狭い画面では縦に並べます。');
    option('enableStepTracking', '手順の進捗管理', '手順を選ぶと、それより前の手順を薄く表示します。');
    option('showCookwareList', '調理器具一覧を表示', 'レシピの冒頭に調理器具を一覧表示します。');
    option('showQuantitiesInline', '手順に分量を表示', '作り方の中で材料名に分量を添えます。');

    new Setting(containerEl).setName('タイマー').setHeading();
    option('showTimersList', 'タイマー一覧を表示', 'レシピの冒頭にタイマーを一覧表示します。');
    option('showTimersInline', '手順からタイマーを操作', '作り方の中の時間を選んでタイマーを開始できます。');
    option('showTotalTime', '合計時間を表示', 'レシピの冒頭に、指定された合計時間または準備時間と調理時間の合計を表示します。');
    option('timersTick', 'タイマーの動作音', 'タイマーの動作中に秒を刻む音を鳴らします。');
    option('timersRing', 'タイマー終了時のアラーム', '終了通知をすべて閉じるまで音を鳴らします。オフでも通知は表示します。');

    new Setting(containerEl).setName('表示名').setHeading();
    const label = (key: LabelKey, name: string, fallback: string, desc = '空欄にすると既定の表示名を使います。') =>
      new Setting(containerEl).setName(name).setDesc(desc).addText(text => {
        text.inputEl.setAttribute('aria-label', name);
        text.setValue(settings[key]).setPlaceholder(fallback).onChange(value => {
          settings[key] = value;
          return this.save(true);
        });
      });
    label('metadataLabel', '詳細の見出し', '詳細');
    label('ingredientLabel', '材料の見出し', '材料');
    label('servingsLabel', '人数の単位', '人分');
    label('cookwareLabel', '調理器具の見出し', '調理器具');
    label('timersLabel', 'タイマーの見出し', 'タイマー');
    label('methodLabel', '作り方の見出し', '作り方');

    new Setting(containerEl).setName('時間単位').setHeading();
    const unitDesc = '認識する単位の別名を半角カンマで区切って追加します。既定の日本語と英語の単位も使えます。';
    label('secondsLabel', '秒の別名', DEFAULT_SECONDS_LABELS, unitDesc);
    label('minutesLabel', '分の別名', DEFAULT_MINUTES_LABELS, unitDesc);
    label('hoursLabel', '時間の別名', DEFAULT_HOURS_LABELS, unitDesc);
  }
}
