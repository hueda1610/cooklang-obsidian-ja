/** セクション別の表示では、同じ材料が複数のセクションに登場しても各セクション内だけで合算する（#69）。 */
import type { SectionView } from './sectionHelpers';
import { aggregateIngredients, type AggInput, type IngredientRow } from './ingredientAggregator';

export interface IngredientGroup {
    /** 見出しのないセクションは null。 */
    name: string | null;
    rows: IngredientRow[];
}

export function buildSectionGroups(
    sections: SectionView[],
    inputForIndex: (index: number) => AggInput | null,
): IngredientGroup[] {
    const groups: IngredientGroup[] = [];
    for (const section of sections) {
        const inputs: AggInput[] = [];
        for (const index of section.ingredientIndices) {
            const input = inputForIndex(index);
            if (input) inputs.push(input);
        }
        const rows = aggregateIngredients(inputs);
        if (rows.length) {
            groups.push({ name: section.name, rows });
        }
    }
    return groups;
}
