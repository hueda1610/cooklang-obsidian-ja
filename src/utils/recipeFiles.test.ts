import { describe, expect, it, vi } from 'vitest';
import { convertRecipeContent, isRecipeFile, newRecipeContent, recipeConversionPath, recipeFormat,
    recipeImageBasenames, recipeName, type RecipeFormat } from './recipeFiles';
import { getRecipeStepImage } from './stepImages';
import { defaultRecipeTemplate } from './recipeTemplate';
import { getRecipeMainImage } from './recipeImages';

describe('レシピのファイル形式', () => {
    it.each([
        ['Dinner.cook', undefined, true], ['Dinner.cook.md', undefined, true],
        ['Dinner.cook.md', { recipe: false }, true], ['Dinner.md', { recipe: true }, true],
        ['Dinner.md', { recipe: 'true' }, false], ['Dinner.md', { recipe: false }, false],
        ['Dinner.md', undefined, false], ['Dinner.txt', { recipe: true }, false],
    ])('%s の識別子 %j を判定する', (path, metadata, expected) => {
        expect(isRecipeFile(path, metadata)).toBe(expected);
    });

    it('ファイル名にピリオドがある場合も複合拡張子を一つの形式として扱う', () => {
        expect(recipeFormat('Meals/Dinner.v2.cook.md')).toBe('cook.md');
        expect(recipeName('Meals/Dinner.v2.cook.md')).toBe('Dinner.v2');
        for (const source of ['cook', 'cook.md', 'md']) {
            for (const target of ['cook', 'cook.md', 'md'] as RecipeFormat[]) {
                expect(recipeConversionPath(`Meals/Dinner.${source}`, target)).toBe(`Meals/Dinner.${target}`);
            }
        }
    });

    it('新規作成時は全項目を既定で含め、Markdown のみに識別子を付ける', () => {
        const fields = 'title: ""\nservings:\ntags: []\nimage: ""\ndone: false\n';
        expect(newRecipeContent('cook')).toBe(`---\n${fields}---\n\n`);
        expect(newRecipeContent('md')).toBe(`---\nrecipe: true\n${fields}---\n\n`);
        expect(newRecipeContent('cook.md')).toBe(newRecipeContent('md'));
    });

    it('任意項目をすべて外しても Markdown の識別子は必ず真偽値で残す', () => {
        const template = defaultRecipeTemplate();
        for (const field of Object.values(template)) field.enabled = false;
        expect(newRecipeContent('cook', template)).toBe('');
        expect(newRecipeContent('md', template)).toBe('---\nrecipe: true\n---\n\n');
        expect(newRecipeContent('cook.md', template)).toBe(newRecipeContent('md', template));
    });

    it('文字列や一覧の項目は引用し、人数と完了状態は数値と真偽値として出力する', () => {
        const template = defaultRecipeTemplate();
        template.title.value = '具: "野菜" # ひとこと\nrecipe: false';
        template.servings.value = 4;
        template.tags.value = ['001', 'false', '2026-12-14', '昼食'];
        template.image.value = 'https://example.com/a.jpg?b=3#z';
        template.done.value = true;
        const lines = newRecipeContent('md', template).split('\n');
        expect(lines).toEqual([
            '---', 'recipe: true', 'title: ' + JSON.stringify(template.title.value),
            'servings: 4', 'tags: ["001","false","2026-12-14","昼食"]',
            'image: "https://example.com/a.jpg?b=3#z"', 'done: true', '---', '', '',
        ]);
        template.title.enabled = false;
        template.done.enabled = false;
        expect(newRecipeContent('md', template)).not.toMatch(/^(title|done):/m);
    });

    it('手順ごとに通常の画像名を優先し、旧形式も検索する', () => {
        const names = recipeImageBasenames('Meals/Dinner.cook.md');
        const images = [
            { basename: 'Dinner.cook.1', extension: 'jpg' },
            { basename: 'Dinner.1', extension: 'png' },
            { basename: 'Dinner.cook.2', extension: 'jpg' },
        ];
        expect(names).toEqual(['Dinner', 'Dinner.cook']);
        expect(getRecipeStepImage(1, names, images)).toBe(images[1]);
        expect(getRecipeStepImage(2, names, images)).toBe(images[2]);
        expect(getRecipeStepImage(3, names, images)).toBeNull();
        for (const format of ['cook', 'md'] as const) {
            const path = recipeConversionPath('Meals/Dinner.cook.md', format);
            expect(getRecipeStepImage(2, recipeImageBasenames(path), images)).toBe(images[2]);
        }
    });

    it('完成写真は通常の画像名を優先し、見つからなければ旧形式を使う', () => {
        const legacy = { basename: 'Dinner.cook' };
        const canonical = { basename: 'Dinner' };
        expect(getRecipeMainImage('Meals/Dinner.cook.md', [legacy, canonical])).toBe(canonical);
        expect(getRecipeMainImage('Meals/Dinner.cook.md', [legacy])).toBe(legacy);
        for (const format of ['cook', 'md'] as const) {
            const path = recipeConversionPath('Meals/Dinner.cook.md', format);
            expect(getRecipeMainImage(path, [legacy])).toBe(legacy);
            expect(getRecipeMainImage(path, [legacy, canonical])).toBe(canonical);
        }
    });
});

describe('レシピのフロントマターの変換', () => {
    // テストでは YAML の部分集合の JSON を使う。実行時には Obsidian の関数を渡す。
    const yaml = { parse: JSON.parse, stringify: JSON.stringify };

    it('入れ子のプロパティと Cooklang 本文を保持する', () => {
        const metadata = { title: 'Dinner', servings: 4, tags: ['dinner'], author: { name: 'A' }, image: 'https://example.com/夕食.png', recipe: false };
        const body = '\n@ごはん{2%cup}と@砂糖{大さじ1と1/2}を~{10〜15分}混ぜる。\n\n>> source: 本\n';
        const converted = convertRecipeContent(`---\n${JSON.stringify(metadata)}\n---\n${body}`, 'md', yaml);
        expect(converted).toBe(`---\n${JSON.stringify({ ...metadata, recipe: true })}\n---\n${body}`);
        expect(convertRecipeContent(converted, 'cook', yaml)).toBe(converted);
    });

    it('真偽値の識別子があればフロントマターを再出力しない', () => {
        const codec = { parse: vi.fn(() => ({ recipe: true })), stringify: vi.fn() };
        const source = '---\n# Keep this comment\nrecipe: true\n---\nMix.';
        expect(convertRecipeContent(source, 'cook.md', codec)).toBe(source);
        expect(codec.stringify).not.toHaveBeenCalled();
    });

    it('プロパティ追加時も BOM、CRLF、本文を保持する', () => {
        const source = '\uFEFFMix @rice{}\r\n\r\nServe.';
        expect(convertRecipeContent(source, 'md', yaml))
            .toBe('\uFEFF---\r\n{"recipe":true}\r\n---\r\nMix @rice{}\r\n\r\nServe.');
    });

    it('空のマッピングと YAML の終了記号を扱う', () => {
        const codec = { parse: () => null, stringify: () => 'recipe: true\n' };
        expect(convertRecipeContent('---\n\n...\nMix.', 'md', codec)).toBe('---\nrecipe: true\n---\nMix.');
    });

    it.each(['---\nrecipe: true', '---\n[1,2]\n---\nMix.', '---\n"scalar"\n---\nMix.', '---\n{bad}\n---\nMix.'])
    ('変更前に不正な YAML またはマッピング以外の値を検出する %s', source => {
        expect(() => convertRecipeContent(source, 'md', yaml)).toThrow();
        expect(() => convertRecipeContent(source, 'cook', yaml)).toThrow();
    });
});
