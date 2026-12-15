import { RECIPE_FORMATS, type RecipeFormat } from './recipeFiles';
import { defaultRecipeTemplate, loadRecipeTemplate } from './recipeTemplate';

import { defaultUnits, previousDefaultUnits } from './japaneseQuantities';

export class CooklangSettings {
  ingredientUnits = defaultUnits;
  ingredientUnitsVersion = 2;
  /** 各バージョンで更新履歴を一度だけ表示するための記録。 */
  lastSeenVersion?: string;
  pdfFontPath?: string;
  pdfBoldFontPath?: string;
  showImages: boolean = true;
  showIngredientList: boolean = true;
  showCookwareList: boolean = true;
  showTimersList: boolean = false;
  showTotalTime: boolean = true;
  showTimersInline: boolean = true;
  showQuantitiesInline: boolean = false;
  timersTick: boolean = true;
  timersRing: boolean = true;
  highlightIngredientCookware: boolean = false;
  groupIngredientsBySection: boolean = false;
  defaultView: 'source' | 'preview' = 'source';
  defaultRecipeFormat: RecipeFormat = 'md';
  recipeTemplate = defaultRecipeTemplate();
  showServingsScaler: boolean = true;
  twoColumnLayout: boolean = true;
  enableStepTracking: boolean = true;
  servingsLabel: string = "";
  metadataLabel: string = "";
  ingredientLabel: string = "";
  cookwareLabel: string = "";
  timersLabel: string = "";
  methodLabel: string = "";
  secondsLabel: string = "";
  minutesLabel: string = "";
  hoursLabel: string = "";
}

export function loadSettings(data: unknown): CooklangSettings {
    const settings = new CooklangSettings();
    if (!data || typeof data !== 'object') return settings;
    const stored = data as Record<string, unknown>;

    // 既知の設定だけを引き継ぎ、廃止した lineWrap や不明なキーを再保存しない。
    for (const [key, initial] of Object.entries(settings)) {
        if (key === 'ingredientUnitsVersion') continue;
        const value = stored[key];
        if (typeof value === typeof initial && typeof value !== 'object') {
            Reflect.set(settings, key, value);
        }
    }
    // 旧版の既定値だけを更新する。後で削除した単位は再登録しない。
    if (stored.ingredientUnitsVersion === undefined && stored.ingredientUnits === previousDefaultUnits) {
        settings.ingredientUnits = defaultUnits;
    }
    for (const key of ['lastSeenVersion', 'pdfFontPath', 'pdfBoldFontPath'] as const) {
        if (typeof stored[key] === 'string') settings[key] = stored[key];
    }
    if (!RECIPE_FORMATS.includes(settings.defaultRecipeFormat)) settings.defaultRecipeFormat = 'md';
    if (settings.defaultView !== 'preview') settings.defaultView = 'source';
    settings.recipeTemplate = loadRecipeTemplate(stored.recipeTemplate);
    return settings;
}
