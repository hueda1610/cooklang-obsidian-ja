/**
 * WASM の参照集約とは別に、同名の材料を表示名ごとに初出順でまとめる。
 * Math.js が換算できる単位は合算し、未知の単位は同じ表記ごとに計算する。
 * 範囲と文字列は数値の合計と並べて表示する。
 */
import { formatJapaneseMeasure } from './quantityValue';
import {
    addDependencies,
    create,
    createUnitDependencies,
    unitDependencies,
    type Unit,
} from 'mathjs';

export interface RecipeRefTarget {
    /** 参照先のレシピの表示名。 */
    name: string;
    /** 参照パスの構成要素。 */
    components: string[];
    /** 参照時に指定された数量。 */
    quantity: number | null;
    /** 人数・出来上がり量の単位。単位なしは倍率を表す。 */
    unit: string | null;
}

export interface AggInput {
    name: string;
    /** 合算可能な分量。 */
    quantityValue: number | null;
    /** 数値に付く単位。 */
    unit: string | null;
    /** 範囲や文字列など、合算しない分量の表記。 */
    quantityText: string | null;
    note: string | null;
    /** 他のレシピへの参照があれば格納する。 */
    reference: RecipeRefTarget | null;
}

export interface IngredientRow {
    name: string;
    /** 合計の表示。分量がなければ null。 */
    displayQty: string | null;
    /** 下ごしらえ別の分量を初出順に保持する。 */
    preparations: IngredientPreparationRow[];
    reference: RecipeRefTarget | null;
}

export interface IngredientPreparationRow {
    name: string;
    displayQty: string | null;
}

/** 小数第2位まで丸め、末尾の余分なゼロを取り除く。 */
export function formatQuantity(n: number): string {
    return String(Math.round(n * 100) / 100);
}

const unitMath = create({ addDependencies, createUnitDependencies, unitDependencies });
unitMath.createUnit('tbsp', { definition: '1 tablespoon', aliases: ['tbs'] });
unitMath.createUnit('tsp', '1 teaspoon');

type QuantityBucket =
    | { type: 'unit'; total: Unit }
    | { type: 'raw'; key: string; sum: number; unitDisplay: string };

interface QuantityAccumulator {
    quantities: QuantityBucket[];
    textParts: string[];
}

const MATHJS_UNIT_ALIASES: Record<string, string> = {
    'fl oz': 'floz',
    'fl. oz.': 'floz',
};

/** 英語の単位の単数形と複数形をまとめる。 */
function normalizeUnit(unit: string | null): string {
    return (unit ?? '').trim().toLowerCase().replace(/s$/, '');
}

function parsedUnit(value: number, unit: string | null): Unit | null {
    if (!unit?.trim()) return null;
    try {
        const normalized = unit.trim().toLowerCase();
        return unitMath.unit(value, MATHJS_UNIT_ALIASES[normalized] ?? unit);
    } catch {
        return null;
    }
}

function addQuantity(accumulator: QuantityAccumulator, item: AggInput): void {
    if (item.quantityValue !== null) {
        const quantity = parsedUnit(item.quantityValue, item.unit);
        if (quantity) {
            const bucket = accumulator.quantities.find(
                (candidate): candidate is Extract<QuantityBucket, { type: 'unit' }> =>
                    candidate.type === 'unit' && candidate.total.equalBase(quantity),
            );
            if (bucket) {
                bucket.total = unitMath.add(bucket.total, quantity) as Unit;
            } else {
                accumulator.quantities.push({ type: 'unit', total: quantity });
            }
        } else {
            const key = normalizeUnit(item.unit);
            const bucket = accumulator.quantities.find(
                (candidate): candidate is Extract<QuantityBucket, { type: 'raw' }> =>
                    candidate.type === 'raw' && candidate.key === key,
            );
            if (bucket) {
                bucket.sum += item.quantityValue;
            } else {
                accumulator.quantities.push({
                    type: 'raw',
                    key,
                    sum: item.quantityValue,
                    unitDisplay: item.unit ?? '',
                });
            }
        }
    } else if (item.quantityText) {
        accumulator.textParts.push(item.quantityText);
    }
}

function displayQuantity(accumulator: QuantityAccumulator): string | null {
    const parts = accumulator.quantities.map(bucket => {
        if (bucket.type === 'unit') return bucket.total.toBest().format({ precision: 3 });
        const { sum, unitDisplay } = bucket;
        return formatJapaneseMeasure(sum, unitDisplay)
            ?? (unitDisplay ? `${formatQuantity(sum)} ${unitDisplay}` : formatQuantity(sum));
    });
    parts.push(...accumulator.textParts);
    return parts.length ? parts.join(' + ') : null;
}

export function aggregateIngredients(items: AggInput[]): IngredientRow[] {
    const order: string[] = [];
    const groups = new Map<string, {
        name: string;
        total: QuantityAccumulator;
        preparationOrder: string[];
        preparations: Map<string, QuantityAccumulator>;
        reference: RecipeRefTarget | null;
    }>();

    for (const item of items) {
        let group = groups.get(item.name);
        if (!group) {
            group = {
                name: item.name,
                total: { quantities: [], textParts: [] },
                preparationOrder: [],
                preparations: new Map(),
                reference: null,
            };
            groups.set(item.name, group);
            order.push(item.name);
        }

        addQuantity(group.total, item);

        const preparationName = item.note?.trim();
        if (preparationName) {
            let preparation = group.preparations.get(preparationName);
            if (!preparation) {
                preparation = { quantities: [], textParts: [] };
                group.preparations.set(preparationName, preparation);
                group.preparationOrder.push(preparationName);
            }
            addQuantity(preparation, item);
        }

        if (group.reference === null && item.reference) group.reference = item.reference;
    }

    return order.map(name => {
        const group = groups.get(name)!;
        return {
            name: group.name,
            displayQty: displayQuantity(group.total),
            preparations: group.preparationOrder.map(preparationName => ({
                name: preparationName,
                displayQty: displayQuantity(group.preparations.get(preparationName)!),
            })),
            reference: group.reference,
        };
    });
}
