import { afterAll, describe, expect, it } from 'vitest';
import { Parser } from '@cooklang/cooklang';
import { ingredientUnits, japaneseQuantity, parseIngredientUnits, prepareRecipeForParser } from './japaneseQuantities';

// 実際の構文木のバイト位置と、倍率指定時の単位換算を検証する。
const parser = new Parser();
afterAll(() => parser.free());
const prepare = (source: string) => prepareRecipeForParser(source, parser);
const parse = (source: string, scale?: number) => parser.parse(prepare(source), scale).recipe;

describe('日本語の分量と時間', () => {
    it.each([
        ['600g', '600%g'], ['=600g', '=600%g'], ['2個', '2%個'], ['1/2本', '1/2%本'],
        ['1.5カップ', '1.5%カップ'], ['カップ1 1/2', '1 1/2%カップ'], ['大さじ4', '4%大さじ'],
        ['小さじ1/2', '1/2%小さじ'], ['大さじ1と1/2', '1 1/2%大さじ'], ['小さじ 0.25', '0.25%小さじ'],
    ])('材料「%s」は「%s」と同じ分量になる', (compact, standard) => {
        const source = `@材料{${compact}}`;
        expect(prepare(source)).toBe(`@材料{${standard}}`);
        for (const scale of [undefined, 0.5, 2]) {
            expect(parse(source, scale).ingredients[0].quantity).toEqual(
                parser.parse(`@材料{${standard}}`, scale).recipe.ingredients[0].quantity);
        }
    });

    it('倍率を変えると材料だけが変わり、時間の両端は保たれる', () => {
        const source = '@鶏肉{600g}と@マヨネーズ{大さじ1と1/2}を混ぜ~{10分}待ち、~蒸らし{10〜15分}。';
        const recipe = parse(source, 2);
        expect(recipe.ingredients.map(item => item.quantity)).toMatchObject([
            { unit: 'kg', value: { type: 'number', value: { value: 1.2 } } },
            { unit: '大さじ', value: { type: 'number', value: { value: 3 } } },
        ]);
        expect(recipe.timers.map(item => item.quantity)).toMatchObject([
            { unit: 'min', value: { type: 'number', value: { value: 10 } } },
            { unit: 'min', value: { type: 'range', value: { start: { value: 10 }, end: { value: 15 } } } },
        ]);
        expect(parse('~{10分}').timers).toEqual(parse('~{10%min}').timers);
    });

    it.each(['〜', '～', '-', '–', '—'])('時間の区切り「%s」から範囲を作る', separator => {
        expect(prepare(`~休憩{1/2${separator}1時間}と~{45秒}`)).toBe('~休憩{1/2-1%h}と~{45%s}');
    });

    it('UTF-8 の位置をたどり、コメント、注釈、メタデータやエスケープを置換しない', () => {
        const source = [
            '---', 'title: "@米{600g}"', '---', '> @米{600g}', '', '= @米{600g} =',
            '🍙 {600g} \\@米{600g} [- @米{600g} -] @水{1L}(例 @米{600g}) -- @米{600g}',
            '', '🍚 @米{600%g}を#鍋{1個}で~{10分}。',
        ].join('\r\n');
        expect(prepare(source)).toBe(source.replace('{1L}', '{1%L}').replace('{10分}', '{10%min}'));
        expect(prepare(prepare(source))).toBe(prepare(source));
    });

    it('BOM と YAML の終端を解析用コピーで揃え、タイトルを材料として扱わない', () => {
        const source = '\uFEFF---\r\ntitle: "@鶏肉{600g}"\r\n...\r\n@肉{600g}\r\n...';
        expect(prepare(source)).toBe('---\r\ntitle: "@鶏肉{600g}"\r\n---\r\n@肉{600%g}\r\n...');
        expect(parse(source).ingredients.map(i => i.name)).toEqual(['肉']);
    });

    it('数量に読み替えられない入力や明示した標準記法は元のまま渡す', () => {
        const source = '@水{約2杯} @米{600%g} @油{大さじ1弱} @塩{少々} @肉{3切} @塩{1/2%小さじ} ~{1時間30分} ~{10分程度}';
        expect(prepare(source)).toBe(source);
        expect(japaneseQuantity('10〜20〜30分', 'timer')).toBeNull();
        expect(japaneseQuantity('1/4294967296g', 'ingredient')).toBeNull();
        expect(japaneseQuantity('大さじ1/0', 'ingredient')).toBeNull();
    });

    it('分母0で他の材料まで読めなくなるのを防ぎ、該当量を示す', () => {
        const recipe = parse('@塩{1/0%g} @酢{大さじ1/0} @水{50ml} ~{1/0分}', 2);
        expect(recipe.ingredients.map(item => item.quantity?.value)).toMatchObject([
            { type: 'text', value: '（分母が0）1/0' },
            { type: 'text', value: '（分母が0）大さじ1/0' },
            { type: 'number', value: { value: 100 } },
        ]);
        expect(recipe.timers[0].quantity?.value).toEqual({ type: 'text', value: '（分母が0）1/0分' });
    });
});

it('設定した単位と標準記法を使い分ける', () => {
    const source = '@豆{2〜3粒} @米{20g} @水{50%ml} @塩{1〜2%g}';
    expect(prepareRecipeForParser(source, parser, ['粒'])).toBe('@豆{2-3%粒} @米{20g} @水{50%ml} @塩{1-2%g}');
    expect(japaneseQuantity('1〜2〜3本', 'ingredient')).toBeNull();
});

describe('材料の単位の編集', () => {
    it.each([',', '，', '、', '\n', '\r\n', ' ', '　', '\t'])('区切り %j で追加した単位を人数に合わせて計算する', separator => {
        const labels = ['cm', '振り', 'ふり', 'つまみ', '粒'];
        const units = ingredientUnits(['g', ...labels].join(separator));
        const source = '@生姜{2cm}と@塩{2振り}、@こしょう{4ふり}と@唐辛子{2つまみ}、@豆{2〜4粒}。';
        const recipe = parser.parse(prepareRecipeForParser(source, parser, units), 1.5).recipe;
        expect(recipe.ingredients.map(item => item.quantity?.unit)).toEqual(labels);
        expect(recipe.ingredients.map(item => item.quantity?.value)).toMatchObject([
            ...[3, 3, 6, 3].map(value => ({ type: 'number', value: { value } })),
            { type: 'range', value: { start: { value: 3 }, end: { value: 6 } } },
        ]);
    });

    it('使えない項目だけを警告し、重複や空欄を除いて長い単位を優先する', () => {
        const input = ' ,り　振り\n振り、%g,粒，つまみ,1本,%g,';
        expect(parseIngredientUnits(input)).toEqual({
            units: ['つまみ', '振り', 'り', '粒'], invalid: ['%g', '1本'],
        });
        expect(japaneseQuantity('2振り', 'ingredient', ingredientUnits(input))?.cooklang).toBe('2%振り');
        expect(ingredientUnits('')).toEqual([]);
    });
});
