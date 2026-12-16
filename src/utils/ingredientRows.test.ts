import { afterAll, describe, expect, it } from 'vitest';
import { CooklangRecipe, Parser } from '@cooklang/cooklang';
import { CooklangSettings } from './cooklangSettings';
import { embedSettings } from './embedSettings';
import { buildIngredientDisplayGroups } from './ingredientRows';
import { prepareRecipeForParser } from './japaneseQuantities';
import { newRecipeContent } from './recipeFiles';
import { recipeSections } from './recipePdfModel';

const parser = new Parser();
afterAll(() => parser.free());

function parse(source: string, scale = 1) {
    const raw = parser.parse(prepareRecipeForParser(source, parser), scale);
    return new CooklangRecipe(raw, parser.group_ingredients(raw), parser.group_cookware(raw));
}

describe('原文からプレビュー・埋め込み・PDFまでの分量', () => {
    const source = [
        '@鶏肉{600g}に@マヨネーズ{大さじ1と1/2}と@砂糖{小さじ1/2}を混ぜる。',
        '@マヨネーズ{4%大さじ}と@水{カップ1/2}を加え、~{10〜15分}置く。',
    ].join('\n\n');

    it.each([
        [1, '600 g', '大さじ5と1/2', '小さじ1/2', 'カップ1/2'],
        [1.5, '900 g', '大さじ8と1/4', '小さじ3/4', 'カップ3/4'],
        [2, '1.2 kg', '大さじ11', '小さじ1', 'カップ1'],
    ] as const)('倍率 %s で同名材料を合計し、時間は変えない', (scale, chicken, mayo, sugar, water) => {
        const recipe = parse(source, scale);
        const settings = new CooklangSettings();
        const rows = buildIngredientDisplayGroups(recipe, settings)[0].rows;
        expect(rows.map(row => row.displayQty)).toEqual([chicken, mayo, sugar, water]);
        expect(buildIngredientDisplayGroups(recipe, embedSettings(settings))[0].rows).toEqual(rows);
        const pdf = recipeSections(recipe, true)[0];
        expect(pdf.ingredients).toEqual(rows.map(row => ({ name: row.name, quantity: row.displayQty })));
        expect(pdf.entries[1]).toMatchObject({ timers: ['10〜15分'] });
    });

    it('セクション別に集計し、固定量や曖昧な入力の表記を保つ', () => {
        const recipe = parse('= 下味 =\n@塩{=小さじ1/2}と@塩{少々}。\n\n= 仕上げ =\n@塩{小さじ1/2}と@塩{小さじ1弱}。', 2);
        const settings = new CooklangSettings();
        settings.groupIngredientsBySection = true;
        expect(buildIngredientDisplayGroups(recipe, settings)).toMatchObject([
            { name: '下味', rows: [{ name: '塩', displayQty: '小さじ1/2 + 少々' }] },
            { name: '仕上げ', rows: [{ name: '塩', displayQty: '小さじ1 + 小さじ1弱' }] },
        ]);
    });

    it('雛形で引用した文字列と型を保ち、タイトル内の材料表記を解釈しない', () => {
        const { recipeTemplate } = new CooklangSettings();
        recipeTemplate.title.value = '例: "@水{1L}" #1';
        recipeTemplate.tags.value = ['和食', 'false', '001'];
        recipeTemplate.image.enabled = false;
        recipeTemplate.servings.value = 3;
        const recipe = parse(newRecipeContent('md', recipeTemplate) + source);
        expect(Object.fromEntries(recipe.rawMetadata)).toEqual({
            recipe: true, title: recipeTemplate.title.value, servings: 3,
            tags: ['和食', 'false', '001'], done: false,
        });
        expect(recipe.ingredients).toHaveLength(5);
    });
});

it('人数変更で範囲の両端を換算し、固定量とタイマーはそのまま保つ', () => {
    const recipe = parse('@肉{100〜150g}と@卵{1～2個}と@油{大さじ1/2〜1}、@塩{=1〜2g}を~{10〜15分}煮る。', 1.5);
    const amounts = ['150〜225 g', '1.5〜3 個', '大さじ3/4〜1と1/2', '1〜2 g'];
    expect(buildIngredientDisplayGroups(recipe, new CooklangSettings())[0].rows.map(row => row.displayQty)).toEqual(amounts);
    const section = recipeSections(recipe, true)[0];
    expect(section.ingredients.map(row => row.quantity)).toEqual(amounts);
    expect(section.entries[0]).toMatchObject({ timers: ['10〜15分'] });
});
