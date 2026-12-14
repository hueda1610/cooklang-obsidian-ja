/** WASM の数値は通常の数と、整数部・分子・分母に分かれた分数の2種類。 */
export function numberFromParserValue(value: unknown): number | null {
    if (!value || typeof value !== 'object' || !('type' in value) || !('value' in value)) return null;
    if (value.type === 'regular') {
        return typeof value.value === 'number' && Number.isFinite(value.value) ? value.value : null;
    }
    if (value.type !== 'fraction') return null;
    const fraction = value.value;
    if (!fraction || typeof fraction !== 'object' || !('den' in fraction) || !('num' in fraction)) return null;
    const whole = 'whole' in fraction ? fraction.whole : 0;
    const { num, den } = fraction;
    if (typeof whole !== 'number' || typeof num !== 'number' || typeof den !== 'number'
        || !Number.isFinite(den) || den <= 0) return null;
    const amount = whole + num / den;
    return Number.isFinite(amount) ? amount : null;
}

/** 範囲や「少々」などの文字列は合算しない。 */
export function numericFromQuantity(
    quantity: { value?: { type?: unknown; value?: unknown } } | null | undefined,
): number | null {
    const value = quantity?.value;
    return value?.type === 'number' ? numberFromParserValue(value.value) : null;
}

/** 日本語の計量単位だけ、丸める前の値から表示用の帯分数を求める。 */
export function formatJapaneseMeasure(amount: number, unit?: string | null): string | null {
    if (unit !== '大さじ' && unit !== '小さじ' && unit !== 'カップ') return null;
    if (!Number.isFinite(amount) || amount < 0) return null;

    const whole = Math.floor(amount);
    // 分母の小さい順に試すと最初に一致する分数が既約になる。
    for (let denominator = 2; denominator <= 12; denominator++) {
        const numerator = Math.round((amount - whole) * denominator);
        if (numerator <= 0 || numerator >= denominator) continue;
        if (Math.abs(whole + numerator / denominator - amount) < 1e-9) {
            return unit + (whole ? whole + 'と' : '') + numerator + '/' + denominator;
        }
    }
    // 近いだけの分数に置き換えず、加算に伴う浮動小数点の誤差だけを除く。
    return unit + Number(amount.toPrecision(12));
}
