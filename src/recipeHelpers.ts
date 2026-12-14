// 表示用の関数と、各画面で共通して使う Cooklang の API。
export {
    type CooklangRecipe,
    type FlatIngredient,
    type FlatCookware,
    type FlatTimer,
    getFlatIngredients,
    getFlatCookware,
    getFlatTimers,
    getNumericValue,
    getQuantityValue,
    getQuantityUnit,
    ingredient_display_name,
    cookware_display_name,
    ingredient_should_be_listed,
    grouped_quantity_is_empty,
    grouped_quantity_display
} from '@cooklang/cooklang';

import { type CooklangRecipe, type Quantity, quantity_display as cooklangDisplay } from '@cooklang/cooklang';
import { formatJapaneseMeasure, numericFromQuantity, numberFromParserValue } from './utils/quantityValue';

/** 手順、埋め込み、PDF で材料一覧と同じ計量表記を使う。 */
export function quantity_display(quantity: Quantity): string {
    if (quantity.value?.type === 'range') {
        const { start, end } = quantity.value.value;
        const first = numberFromParserValue(start), last = numberFromParserValue(end);
        if (first !== null && last !== null) {
            const unit = quantity.unit ?? '';
            const a = formatJapaneseMeasure(first, unit), b = formatJapaneseMeasure(last, unit);
            if (a && b) return a + '〜' + b.slice(unit.length);
            return Number(first.toPrecision(12)) + '〜' + Number(last.toPrecision(12)) + (unit ? ' ' + unit : '');
        }
    }
    const amount = numericFromQuantity(quantity);
    const measure = amount === null ? null : formatJapaneseMeasure(amount, quantity.unit);
    return measure ?? cooklangDisplay(quantity);
}

/** 生のメタデータを文字列の辞書にする。 */
export function getMetadata(recipe: CooklangRecipe): Record<string, string> {
    const metadata: Record<string, string> = {};
    recipe.rawMetadata.forEach((value, key) => {
        metadata[String(key)] = String(value);
    });
    return metadata;
}

/** 各手順の参照を材料・調理器具・タイマーの実体に展開する。 */
export function getSteps(recipe: CooklangRecipe) {
    const steps: Array<Array<any>> = [];

    recipe.sections.forEach(section => {
        section.content.forEach((content) => {
            if (content.type === 'step') {
                const step: any[] = [];
                content.value.items.forEach((item) => {
                    if (item.type === 'text') {
                        step.push({
                            type: 'text',
                            value: item.value
                        });
                    } else if (item.type === 'ingredient') {
                        const ing = recipe.ingredients[item.index];
                        step.push({
                            type: 'ingredient',
                            ingredient: ing
                        });
                    } else if (item.type === 'cookware') {
                        const cw = recipe.cookware[item.index];
                        step.push({
                            type: 'cookware',
                            cookware: cw
                        });
                    } else if (item.type === 'timer') {
                        const tm = recipe.timers[item.index];
                        step.push({
                            type: 'timer',
                            timer: tm
                        });
                    }
                });
                steps.push(step);
            } else if (content.type === 'text') {
                steps.push([{
                    type: 'text',
                    value: content.value
                }]);
            }
        });
    });

    return steps;
}
