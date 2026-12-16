import { type CooklangRecipe, type Quantity, ingredient_should_be_listed } from '@cooklang/cooklang';
import { quantity_display } from '../recipeHelpers';
import { formatDuration } from './heroModel';
import { aggregateIngredients, type AggInput } from './ingredientAggregator';
import { ingredientToAggInput } from './ingredientRows';
import { getSections, type SectionEntry } from './sectionHelpers';
import { createUnitMap, formatTimerDuration, timerDurationFromQuantity } from './timeFormatters';

export type TextRange = [number, number];
const words = (...parts: (string | null)[]) => parts.filter(Boolean).join(' ');

function pdfEntry(entry: SectionEntry, inline: boolean, units: Record<string, number>) {
    if (entry.type === 'note') return entry;
    const timers: string[] = [], ingredientRanges: TextRange[] = [];
    let text = '';
    for (const part of entry.step.parts) {
        if (part.type === 'text') text += part.value;
        else if (part.type === 'inlineQuantity') text += quantity_display(part.quantity);
        else if (part.type === 'cookware') text += part.cookware.alias || part.cookware.name;
        else if (part.type === 'timer') {
            const quantity = part.timer.quantity;
            const duration = timerDurationFromQuantity(quantity, units);
            const label = duration ? formatTimerDuration(duration)
                : quantity && quantity_display(quantity) + '（時間を読み取れません）';
            if (duration && label) timers.push(label);
            text += words(label, part.timer.name);
        } else {
            const label = part.ingredient.alias || part.ingredient.name;
            ingredientRanges.push([text.length, text.length + label.length]);
            text += label;
            if (inline && part.ingredient.quantity) text += ' (' + quantity_display(part.ingredient.quantity) + ')';
        }
    }
    return { type: 'step' as const, number: entry.step.globalIndex + 1, text, timers, ingredientRanges };
}

export function recipeSections(recipe: CooklangRecipe, inline = false, units = createUnitMap()) {
    const sections = getSections(recipe);
    if (!sections.length) sections.push({ name: null, entries: [], ingredientIndices: [] });
    const rows: AggInput[][] = sections.map(() => []);
    // 参照分も定義元の節にまとめる。材料だけを先に宣言した場合は最初の節に置く。
    for (const [ingredient, totals] of recipe.groupedIngredients) {
        if (!ingredient_should_be_listed(ingredient)) continue;
        const index = recipe.ingredients.indexOf(ingredient);
        const section = sections.findIndex(s => s.ingredientIndices.includes(index));
        const amounts = [...Object.values(totals.known), ...Object.values(totals.unknown), totals.no_unit, ...totals.other]
            .filter((quantity): quantity is Quantity => quantity != null);
        for (const quantity of amounts.length ? amounts : [null]) rows[Math.max(0, section)].push(ingredientToAggInput({ ...ingredient, quantity }));
    }
    return sections.map(({ name, entries }, i) => ({
        name, entries: entries.map(entry => pdfEntry(entry, inline, units)),
        ingredients: aggregateIngredients(rows[i]).map(({ name, displayQty, preparations }) => {
            const notes = preparations.map(p => preparations.length === 1 && p.displayQty === displayQty
                ? p.name : words(p.displayQty, p.name)).join('; ');
            return { name: words(name, notes && '(' + notes + ')'), quantity: displayQty ?? '' };
        }),
    }));
}

export function recipePdfDetails(recipe: CooklangRecipe, state?: { scale: number; displayServings: number | null }) {
    const { rawMetadata, time } = recipe;
    const servings = String(state?.displayServings ?? recipe.servings ?? '').trim();
    const yieldText = (state?.scale ?? 1) === 1 ? String(rawMetadata.get('yield') ?? '').trim() : '';
    const servingsText = servings && Number.isFinite(Number(servings)) ? servings + '人分' : servings;
    const details = [/servings?|人分/i.test(yieldText) ? '' : servingsText, yieldText];
    const total = time ?? rawMetadata.get('total_time') ?? rawMetadata.get('time');
    if (typeof time === 'object' && time) {
        if (time.prep_time != null) details.push('準備 ' + formatDuration(time.prep_time));
        if (time.cook_time != null) details.push('調理 ' + formatDuration(time.cook_time));
    } else details.push(typeof total === 'number' ? formatDuration(total) : String(total ?? ''));
    return details.filter(value => value.trim());
}
