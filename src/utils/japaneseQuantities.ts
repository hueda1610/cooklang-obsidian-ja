type QuantityKind = 'ingredient' | 'timer';

const timerUnits: Record<string, string> = { 秒: 's', 分: 'min', 時間: 'h' };
const spoonOrCup = /^(大さじ|小さじ|カップ)/;
export const previousDefaultUnits = 'mg,g,kg,ml,mL,l,L,cc,個,本,枚,杯,合,袋,缶,片,玉,束,丁,切れ,パック,大さじ,小さじ,カップ';
export const defaultUnits = previousDefaultUnits + ',cm,振り,ふり,つまみ';

/** 設定欄の入力は残し、簡略記法に使えない項目だけを解析から外す。 */
export function parseIngredientUnits(input: string) {
    const units: string[] = [];
    const invalid: string[] = [];
    for (const token of new Set(input.split(/[,、，\s]+/u))) {
        if (!token) continue;
        if (/^\p{L}+$/u.test(token)) units.push(token);
        else invalid.push(token);
    }
    units.sort((a, b) => b.length - a.length);
    return { units, invalid };
}

export function ingredientUnits(input = defaultUnits): string[] {
    return parseIngredientUnits(input).units;
}
const defaults = ingredientUnits();
const timerSuffix = /(秒|分|時間)$/;
const zeroDenominator = /\d\s*\/\s*0+(?![\d.])/;

// 混合数は小数に丸めず、Cooklang の分数として倍率計算に渡す。
function cooklangNumber(text: string): string | null {
    if (/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)) {
        return Number.isFinite(Number(text)) ? text.replace(/^0+(?=\d)/, '') : null;
    }
    const fraction = /^(?:(\d+)(?:\s*と\s*|\s+))?(\d+)\/(\d+)$/.exec(text);
    if (!fraction) return null;
    const whole = Number(fraction[1] ?? 0);
    const num = Number(fraction[2]);
    const den = Number(fraction[3]);
    // WASM が分数の各項に使う符号なし32ビット整数の範囲を守る。
    if (!den || Math.max(whole, num, den) > 0xffffffff) return null;
    return (whole ? `${whole} ` : '') + `${num}/${den}`;
}

/** 原文上の単位と解析用の分量を組で返す。色分けとプレビューで同じ構文を使う。 */
export function japaneseQuantity(raw: string, kind: QuantityKind, units = defaults): { unit: string; cooklang: string } | null {
    if (/[\r\n]/.test(raw)) return null;
    if (raw.includes('%')) {
        const range = /^\s*(=?)\s*([^%]+?)[〜～–—]([^%]+)%([^%]+)$/.exec(raw);
        if (!range || kind !== 'ingredient') return null;
        const start = cooklangNumber(range[2].trim()), end = cooklangNumber(range[3].trim());
        return start && end ? { unit: range[4], cooklang: range[1] + start + '-' + end + '%' + range[4] } : null;
    }
    const locked = raw.trimStart().startsWith('=');
    const text = raw.trim().replace(/^=\s*/, '');
    const prefix = kind === 'ingredient' && spoonOrCup.exec(text)?.[0];
    const unit = kind === 'timer' ? timerSuffix.exec(text)?.[0]
        : prefix && units.includes(prefix) ? prefix : units.find(u => text.endsWith(u));
    if (!unit) return null;

    const amount = (prefix ? text.slice(unit.length) : text.slice(0, -unit.length)).trim();
    const bounds = amount.split(/[-–—〜～]/);
    if (bounds.length > 2) return null;
    const values = bounds.map(s => cooklangNumber(s.trim()));
    if (values.includes(null)) return null;
    const cooklang = (locked ? '=' : '') + values.join('-') + '%' + (kind === 'timer' ? timerUnits[unit] : unit);
    return { unit, cooklang };
}

// 公式の構文木のうち、レシピの量が書かれた位置だけを使う。位置は UTF-8 のバイト数。
interface Component {
    inner: { quantity: { span: { start: number; end: number } } | null };
}
interface SyntaxTree {
    blocks: Array<{ Step?: { items: Array<{ Ingredient?: Component; Timer?: Component }> } }>;
}

interface AstParser {
    parse_ast(source: string, json: boolean): { value: string; free(): void };
}

function parserFrontmatter(source: string): string {
    const text = source.replace(/^\uFEFF/, '');
    const opening = /^---[ \t]*\r?\n/.exec(text);
    if (!opening) return text;
    const closing = /^(?:---|\.\.\.)[ \t]*\r?$/m.exec(text.slice(opening[0].length));
    if (!closing?.[0].startsWith('...')) return text;
    const offset = opening[0].length + closing.index;
    return text.slice(0, offset) + '---' + text.slice(offset + 3);
}

/** 保存には使わない。構文木で確認した材料・タイマーだけを解析用コピーで標準記法にする。 */
export function prepareRecipeForParser(source: string, parser: AstParser, units = defaults): string {
    const input = parserFrontmatter(source);
    // 標準記法だけのレシピは構文木の再取得を省く。
    if (!/\{[^{}%]+\}/.test(input) && !/[〜～–—]/.test(input) && !zeroDenominator.test(input)) return input;
    const result = parser.parse_ast(input, true);
    let tree: SyntaxTree;
    try {
        const json = result.value;
        if (!json) return input;
        tree = JSON.parse(json);
    } finally {
        result.free();
    }

    const bytes = new TextEncoder().encode(input);
    const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
    let cursor = 0;
    let output = '';
    for (const block of tree.blocks) {
        for (const item of block.Step?.items ?? []) {
            const span = (item.Ingredient ?? item.Timer)?.inner.quantity?.span;
            if (!span) continue;
            const { start, end } = span;
            const value = decoder.decode(bytes.subarray(start, end));
            // 分母0は標準記法でも WASM の例外になる。量を残したまま計算から外す。
            const replacement = zeroDenominator.test(value)
                ? '（分母が0）' + value
                : japaneseQuantity(value, item.Timer ? 'timer' : 'ingredient', units)?.cooklang;
            if (!replacement) continue;
            output += decoder.decode(bytes.subarray(cursor, start)) + replacement;
            cursor = end;
        }
    }
    return cursor ? output + decoder.decode(bytes.subarray(cursor)) : input;
}
