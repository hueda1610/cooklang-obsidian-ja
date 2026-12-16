// ライブラリの型には含まれないが、空の servings は実行時に null となる。
type Servings = number | string | null;

export interface RecipeReferenceScaleRequest {
    quantity: number;
    unit: string | null;
}

/** 未指定なら1人分を基準にする。 */
export function parseServingsValue(servings: Servings | undefined): number | null {
    if (servings == null) return 1;
    if (typeof servings === 'number') {
        return Number.isFinite(servings) && servings > 0 ? servings : null;
    }
    if (typeof servings === 'string') {
        const match = servings.match(/^\s*(\d+(?:\.\d+)?)\s*(?:\p{L}[^\d]*)?$/u);
        if (match) {
            const n = parseFloat(match[1]);
            if (Number.isFinite(n) && n > 0) return n;
        }
    }
    return null;
}

/** パーサーに渡す倍率は指定人数を基準人数で割った値。 */
export function computeScale(targetServings: number, baseServings: number): number {
    if (baseServings <= 0) return 1;
    return targetServings / baseServings;
}

interface ParsedYield {
    quantity: number;
    unit: string;
}

function parseYieldValue(value: unknown): ParsedYield | null {
    if (typeof value !== 'string') return null;
    const match = value.match(/^\s*(\d+(?:\.\d+)?)\s*(?:%|\s)\s*(\S.*?)\s*$/);
    if (!match) return null;
    const quantity = Number(match[1]);
    return quantity > 0
        ? { quantity, unit: match[2].trim() }
        : null;
}

function normalizedUnit(unit: string): string {
    return unit.trim().toLowerCase().replace(/s$/, '');
}

/** 参照元で指定した分量から参照先の倍率を求める。 */
export function computeReferenceScale(
    request: RecipeReferenceScaleRequest | null,
    servings: Servings | undefined,
    yieldValue: unknown,
): number {
    if (!request || !Number.isFinite(request.quantity) || request.quantity <= 0) return 1;
    if (!request.unit?.trim()) return request.quantity;

    if (normalizedUnit(request.unit) === 'serving') {
        const baseServings = parseServingsValue(servings);
        return baseServings === null ? 1 : computeScale(request.quantity, baseServings);
    }

    for (const value of Array.isArray(yieldValue) ? yieldValue : [yieldValue]) {
        const parsedYield = parseYieldValue(value);
        if (parsedYield && normalizedUnit(parsedYield.unit) === normalizedUnit(request.unit)) {
            return request.quantity / parsedYield.quantity;
        }
    }
    return 1;
}

/** 小数部分を残したまま表示可能な人数に制限する。 */
export function clampServings(value: number, min = 1, max = 1000): number {
    return Math.max(min, Math.min(max, value));
}

export interface ServingsState {
    /** 倍率適用前の人数。数値化できなければ null。 */
    baseServings: number | null;
    /** 倍率適用後の表示人数。基準がなければ null。 */
    displayServings: number | null;
}

/**
 * パーサーは人数にも倍率を掛けて丸める。倍率の二重適用を防ぐため、
 * 基準人数は必ず等倍の解析結果から取得する（#83）。
 */
export function deriveServingsState(baseServings: number | null, scale: number): ServingsState {
    if (baseServings == null) return { baseServings: null, displayServings: null };
    return { baseServings, displayServings: clampServings(baseServings * scale) };
}
