import { describe, expect, it } from 'vitest';
import { loadSettings } from './cooklangSettings';
import { defaultUnits, ingredientUnits, previousDefaultUnits } from './japaneseQuantities';
import { newRecipeContent, RECIPE_FORMATS } from './recipeFiles';
import { defaultRecipeTemplate, parseTemplateTags } from './recipeTemplate';

describe('材料の単位の保存と移行', () => {
    it('新規導入時と旧版の既定値に4単位を追加し、削除した単位は復活させない', () => {
        expect(ingredientUnits()).toEqual(expect.arrayContaining(['cm', '振り', 'ふり', 'つまみ']));
        expect(loadSettings(null).ingredientUnits).toBe(defaultUnits);
        const updated = loadSettings({ ingredientUnits: previousDefaultUnits });
        expect(updated.ingredientUnits).toBe(defaultUnits);
        updated.ingredientUnits = previousDefaultUnits;
        expect(loadSettings(JSON.parse(JSON.stringify(updated))).ingredientUnits).toBe(previousDefaultUnits);
    });

    it.each(['', '粒,枚', previousDefaultUnits + '、粒', 'cm、振り\nふり　つまみ\n粒,1本'])(
        '以前に編集した一覧を保存・再読込しても入力を保つ %j', ingredientUnits => {
            const settings = loadSettings({ ingredientUnits });
            expect(loadSettings(JSON.parse(JSON.stringify(settings))).ingredientUnits).toBe(ingredientUnits);
        });
});

describe('新規レシピの設定', () => {
    it.each([null, {}, { defaultRecipeFormat: 'txt' }])('新規・欠損・不正な設定は .md を使う %j', data => {
        expect(loadSettings(data).defaultRecipeFormat).toBe('md');
    });

    it.each(RECIPE_FORMATS)('以前の .%s 設定を保って不足する初期値を補う', defaultRecipeFormat => {
        const old = {
            defaultRecipeFormat, defaultView: 'preview', lineWrap: true,
            minutesLabel: '分間', methodLabel: 'Steps', pdfFontPath: 'Fonts/本文.ttf',
            showImages: false, lastSeenVersion: '0.15.0',
        };
        const settings = loadSettings(old);
        expect(settings).toMatchObject({
            defaultRecipeFormat, defaultView: 'preview', minutesLabel: '分間', methodLabel: 'Steps',
            pdfFontPath: 'Fonts/本文.ttf', showImages: false, lastSeenVersion: '0.15.0',
            recipeTemplate: defaultRecipeTemplate(),
        });
        expect(settings).not.toHaveProperty('lineWrap');
    });

    it('選択状態と初期値を JSON に保存して読み直しても同じ YAML になる', () => {
        const settings = loadSettings(null);
        const template = settings.recipeTemplate;
        template.title.value = '鶏肉の照り焼き';
        template.servings.value = 3;
        template.tags.value = parseTemplateTags(' 和食 , 夕食、 鶏肉，, ');
        template.image.enabled = false;
        template.image.value = 'https://example.com/dinner.png';
        template.done.value = true;
        const reloaded = loadSettings(JSON.parse(JSON.stringify(settings)));
        expect(reloaded).toEqual(settings);
        expect(newRecipeContent(reloaded.defaultRecipeFormat, reloaded.recipeTemplate)).toBe(
            '---\nrecipe: true\ntitle: "鶏肉の照り焼き"\nservings: 3\ntags: ["和食","夕食","鶏肉"]\ndone: true\n---\n\n',
        );
        expect(loadSettings(null).recipeTemplate.tags.value).toEqual([]);
    });

    it('欠けた設定を項目ごとに補い、無効な型や想定外のキーを取り込まない', () => {
        const settings = loadSettings({ recipeTemplate: {
            recipe: { enabled: false, value: false },
            title: { enabled: false, value: 12 },
            servings: { value: 1000 },
            tags: { value: ['dinner', 2] },
            done: { enabled: 'false', value: 'false' },
        } });
        expect(settings.recipeTemplate).toEqual({
            ...defaultRecipeTemplate(),
            title: { enabled: false, value: '' },
            servings: { enabled: true, value: 1000 },
        });
        expect(newRecipeContent('md', settings.recipeTemplate)).toContain('recipe: true\n');
    });

    it.each([0, -1, 1.5, 1001, Infinity, NaN, '4', '4人'])('無効な人数 %s は空欄に戻す', value => {
        const settings = loadSettings({ recipeTemplate: { servings: { value } } });
        expect(settings.recipeTemplate.servings.value).toBeNull();
    });
});

it('公式の推奨プロパティを個別に選択し、単位と初期値を復元する', () => {
    const settings = loadSettings({ ingredientUnits: '粒,つまみ', recipeTemplate: {
        'prep time': { enabled: true, value: '15min' },
        source: { enabled: true, value: '本: #1' },
        yield: { enabled: true, value: '500%ml、350%g' },
        diet: { enabled: true, value: '和食' },
    } });
    const restored = loadSettings(JSON.parse(JSON.stringify(settings)));
    expect(restored.ingredientUnits).toBe('粒,つまみ');
    const text = newRecipeContent('md', restored.recipeTemplate);
    expect(text).toContain('prep time: "15min"');
    expect(text).toContain('source: "本: #1"');
    expect(text).toContain('yield: ["500%ml","350%g"]');
    expect(text).toContain('diet: "和食"');
    expect(text).not.toContain('author:');
});
