import { afterAll, expect, it } from 'vitest';
import { CooklangParser, Parser } from '@cooklang/cooklang';
import { recipeSections, recipePdfDetails } from './recipePdfModel';
import { prepareRecipeForParser } from './japaneseQuantities';
import { createUnitMap } from './timeFormatters';

const parser = new CooklangParser();
const ast = new Parser();
afterAll(() => ast.free());
const parse = (source: string, scale = 1) => parser.parse(prepareRecipeForParser(source, ast), scale)[0];
const separate = '---\ntime: 45\nyield: 12\n---\n>> [mode]: ingredients\n@flour{100%g}\n@water{50%ml}\n@-salt{1%g}\n\n>> [mode]: steps\nMix.';

it.each([
    [separate, 1, false, [{ ingredients: ['100 g flour', '50 ml water'] }]],
    ['== Dough ==\nAdd @flour{100%g}.\n\n== Sauce ==\nAdd @&flour{50%g}.', 2, false,
        [{ ingredients: ['300 g flour'] }, { ingredients: [], entries: [{ text: 'Add flour.' }] }]],
    ['Add @-water{1%L}.', 1, false, [{ ingredients: [], entries: [{ text: 'Add water.' }] }]],
    ['>> [mode]: ingredients\n@flour{100%g}', 1, false, [{ ingredients: ['100 g flour'] }]],
    ['>> [mode]: ingredients\n@flour{100%g}\n@flour{50%g}', 1, false, [{ ingredients: ['150 g flour'] }]],
    ['Add @flour{100%g}(sifted) and @flour{50%g}.', 1, false, [{ ingredients: ['150 g flour (100 g sifted)'] }]],
    ['Add @flour{1-2%g} and @flour{some} and @flour{3%cups}.', 1, false, [{ ingredients: ['3 c + 1-2 g + some flour'] }]],
    ['== Dough ==\nAdd @flour{100%g}(sifted) and @flour{50%g}(unsifted).\n\n== Sauce ==\nAdd @&flour{25%g} and @water{20%ml}.',
        2, false, [{ ingredients: ['350 g flour (200 g sifted; 150 g unsifted)'] }, { ingredients: ['40 ml water'] }]],
    ['Mix @salt{0.1%g}.', 3, true, [{ entries: [{ text: 'Mix salt (300 mg).', ingredientRanges: [[4, 8]] }] }]],
    ['Mix @salt{1/2%tsp} and @flour{1-2%g} for ~{3-5%minutes}.', 1, true,
        [{ entries: [{ text: 'Mix salt (1/2 tsp) and flour (1-2 g) for 3〜5分.', timers: ['3〜5分'] }] }]],
    ['@砂糖{小さじ1/2}と@砂糖{1%小さじ}を~{10〜15分}煮る。', 1.5, true, [{
        ingredients: ['小さじ2と1/4 砂糖'],
        entries: [{ text: '砂糖 (小さじ3/4)と砂糖 (小さじ1と1/2)を10〜15分煮る。', timers: ['10〜15分'] }],
    }]],
    ['@鶏肉{600g}と@マヨネーズ{大さじ1と1/2}を~{10%min}蒸す。', .5, true, [{
        ingredients: ['300 g 鶏肉', '大さじ3/4 マヨネーズ'],
        entries: [{ text: '鶏肉 (300 g)とマヨネーズ (大さじ3/4)を10分蒸す。', timers: ['10分'] }],
    }]],
    ['~{お好み}待つ。', 1, false, [{ entries: [{ text: 'お好み（時間を読み取れません）待つ。', timers: [] }] }]],
])('PDFの材料・手順を組み立てる %s', (source, scale, inline, expected) =>
    expect(recipeSections(parse(source, scale), inline)).toMatchObject(expected));

it('タイマーの単位設定をPDFにも適用する', () => {
    expect(recipeSections(parse('~{2%分間}煮る。'), false, createUnitMap('分間')))
        .toMatchObject([{ entries: [{ text: '2分煮る。', timers: ['2分'] }] }]);
});

it.each([
    [separate, undefined, ['12', '45分']],
    ['---\nprep time: 10\ncook time: 80\n---\nMix.', undefined, ['準備 10分', '調理 1時間20分']],
    ['---\nservings: 2\nyield: 12\n---\nMix.', { scale: 2, displayServings: 4 }, ['4人分']],
    ['---\nservings: 2人分\n---\nMix.', undefined, ['2人分']],
    ['---\nservings: 2\nyield: 2人分\n---\nMix.', undefined, ['2人分']],
])('PDFに人数と所要時間を表示する %s', (source, state, expected) =>
    expect(recipePdfDetails(parse(source), state)).toEqual(expected));
