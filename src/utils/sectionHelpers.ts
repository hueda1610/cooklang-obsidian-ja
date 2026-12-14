/** セクションと本文の順序を保ったまま、手順を画面と PDF で使える形にまとめる。 */
import type {
    CooklangRecipe,
    Ingredient,
    Cookware,
    Timer,
    Quantity,
} from '@cooklang/cooklang';

export type StepPart =
    | { type: 'text'; value: string }
    | { type: 'ingredient'; ingredient: Ingredient }
    | { type: 'cookware'; cookware: Cookware }
    | { type: 'timer'; timer: Timer }
    | { type: 'inlineQuantity'; quantity: Quantity };

export interface StepView {
    /** セクション内の手順番号。パーサーの値は1から始まる。 */
    number: number;
    /** レシピ全体の通し番号。進捗管理では0から数える。 */
    globalIndex: number;
    parts: StepPart[];
}

export type SectionEntry =
    | { type: 'step'; step: StepView }
    | { type: 'note'; note: string };

export interface SectionView {
    name: string | null;
    /** 原文に出現した順に手順とメモを保持する。 */
    entries: SectionEntry[];
    /** このセクションで参照する材料の添字を、重複を除いて初出順に記録する。 */
    ingredientIndices: number[];
}

/** バックスラッシュによる改行後にパーサーが残したメモの行頭記号を取り除く。 */
export function normalizeNoteText(note: string): string {
    return note.replace(/\n[ \t]*>[ \t]?/g, '\n');
}

export function getSections(recipe: CooklangRecipe): SectionView[] {
    const result: SectionView[] = [];
    let globalIndex = 0;

    for (const section of recipe.sections) {
        const view: SectionView = {
            name: section.name ?? null,
            entries: [],
            ingredientIndices: [],
        };
        const seen = new Set<number>();

        for (const content of section.content) {
            if (content.type === 'text') {
                view.entries.push({ type: 'note', note: normalizeNoteText(content.value) });
                continue;
            }
            const step = content.value;
            const parts: StepPart[] = [];
            for (const item of step.items) {
                if (item.type === 'text') {
                    parts.push({ type: 'text', value: item.value });
                } else if (item.type === 'ingredient') {
                    const ingredient = recipe.ingredients[item.index];
                    parts.push({ type: 'ingredient', ingredient });
                    if (!seen.has(item.index)) {
                        seen.add(item.index);
                        view.ingredientIndices.push(item.index);
                    }
                } else if (item.type === 'cookware') {
                    parts.push({ type: 'cookware', cookware: recipe.cookware[item.index] });
                } else if (item.type === 'timer') {
                    parts.push({ type: 'timer', timer: recipe.timers[item.index] });
                } else if (item.type === 'inlineQuantity') {
                    parts.push({
                        type: 'inlineQuantity',
                        quantity: recipe.inlineQuantities[item.index],
                    });
                }
            }
            view.entries.push({
                type: 'step',
                step: { number: step.number, globalIndex: globalIndex++, parts },
            });
        }
        result.push(view);
    }
    return result;
}

/** 名前付きのセクションが一つでもあるかを判定する。 */
export function hasNamedSections(sections: SectionView[]): boolean {
    return sections.filter(s => s.name && s.name.trim().length > 0).length > 0;
}
