import { numberFromParserValue } from './quantityValue';

export const DEFAULT_SECONDS_LABELS = '秒,s,sec,secs,second,seconds';
export const DEFAULT_MINUTES_LABELS = '分,m,min,mins,minute,minutes';
export const DEFAULT_HOURS_LABELS = '時間,h,hr,hrs,hour,hours';

export interface TimerDuration {
    minimumSeconds: number;
    maximumSeconds: number;
}

interface TimerQuantityLike {
    value?: {
        type?: unknown;
        value?: unknown;
    };
    unit?: unknown;
}

/** 動作中は時計形式で表示し、1分未満なら秒だけにする。 */
export function formatTime(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else if (minutes > 0) {
        return `${minutes}:${secs.toString().padStart(2, '0')}`;
    } else {
        return `${secs}秒`;
    }
}

/** 手順や読み上げでは単位を明示する。 */
export function formatDurationSeconds(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    const rest = seconds % 60;
    return (hours ? `${hours}時間` : '') + (minutes ? `${minutes}分` : '')
        + (rest || seconds === 0 ? `${rest}秒` : '');
}

export function formatTimerDuration({ minimumSeconds: min, maximumSeconds: max }: TimerDuration): string {
    if (min === max) return formatDurationSeconds(min);
    // 両端を同じ単位で表せるときだけ「10〜15分」のようにまとめる。
    if (min % 3600 === 0 && max % 3600 === 0) return `${min / 3600}〜${max / 3600}時間`;
    if (min % 60 === 0 && max % 60 === 0) return `${min / 60}〜${max / 60}分`;
    if (max < 60) return `${min}〜${max}秒`;
    return `${formatDurationSeconds(min)}〜${formatDurationSeconds(max)}`;
}

/** 範囲の両端がちょうど分単位のときだけ1分刻みにする。 */
export function timerRangeStep(duration: TimerDuration): number {
    return duration.minimumSeconds % 60 === 0 && duration.maximumSeconds % 60 === 0
        ? 60
        : 1;
}

/** 範囲の中央に最も近い選択値を初期値とする。 */
export function timerRangeMidpoint(duration: TimerDuration): number {
    const step = timerRangeStep(duration);
    const midpointSteps = Math.round(
        (duration.maximumSeconds - duration.minimumSeconds) / step / 2,
    );
    return Math.min(
        duration.maximumSeconds,
        duration.minimumSeconds + midpointSteps * step,
    );
}

/** 利用者の別名を追加しても標準単位と日本語の解釈は変えない。 */
export function createUnitMap(minutesLabel = '', hoursLabel = '', secondsLabel = ''): Record<string, number> {
    const unitMap: Record<string, number> = Object.create(null);
    addUnitLabels(unitMap, secondsLabel, 1);
    addUnitLabels(unitMap, minutesLabel, 60);
    addUnitLabels(unitMap, hoursLabel, 3600);
    addUnitLabels(unitMap, DEFAULT_SECONDS_LABELS, 1);
    addUnitLabels(unitMap, DEFAULT_MINUTES_LABELS, 60);
    addUnitLabels(unitMap, DEFAULT_HOURS_LABELS, 3600);
    return unitMap;
}

export function timerUnitMap(settings: {
    minutesLabel?: string;
    hoursLabel?: string;
    secondsLabel?: string;
}): Record<string, number> {
    return createUnitMap(settings.minutesLabel, settings.hoursLabel, settings.secondsLabel);
}

function addUnitLabels(unitMap: Record<string, number>, labels: string, multiplier: number): void {
    labels
        .split(/[,、]/)
        .map(label => label.trim().toLowerCase())
        .filter(Boolean)
        .forEach(label => {
            unitMap[label] = multiplier;
        });
}

/** WASM が返す構造化された数値・範囲と、単位を続けて書いた文字列を同じ秒数にそろえる。 */
export function timerDurationFromQuantity(
    quantity: TimerQuantityLike | null | undefined,
    unitMap: Record<string, number>,
): TimerDuration | null {
    const value = quantity?.value;
    if (!value) return null;

    if (value.type === 'text') {
        const text = String(value.value).trim();
        if (quantity.unit == null) return timerDurationFromText(text, unitMap);
        // 「10〜15%分」は数値の範囲だが、「10分%h」のように単位が重なる場合は採用しない。
        if (!/^[\d./と\s–—〜～-]+$/.test(text)) return null;
        return timerDurationFromText(text + String(quantity.unit).trim(), unitMap);
    }

    const unit = quantity.unit;
    const multiplier = unit === null || unit === undefined
        ? 1
        : unitMap[String(unit).trim().toLowerCase()];
    if (multiplier === undefined) return null;

    if (value.type === 'number') {
        const amount = numberFromParserValue(value.value);
        return amount === null ? null : normalizedDuration(amount * multiplier);
    }

    if (value.type === 'range') {
        const range = objectRecord(value.value);
        const start = numberFromParserValue(range?.start);
        const end = numberFromParserValue(range?.end);
        if (start === null || end === null) return null;
        return normalizedDuration(start * multiplier, end * multiplier);
    }

    return null;
}

function objectRecord(value: unknown): Record<string, unknown> | null {
    return typeof value === 'object' && value !== null
        ? value as Record<string, unknown>
        : null;
}

function finiteNumber(value: unknown): number | null {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

function normalizedDuration(first: number, second: number = first): TimerDuration | null {
    if (!Number.isFinite(first) || !Number.isFinite(second)) return null;
    const minimumSeconds = Math.round(Math.min(first, second));
    const maximumSeconds = Math.round(Math.max(first, second));
    if (minimumSeconds <= 0 || !Number.isSafeInteger(maximumSeconds)) return null;
    return { minimumSeconds, maximumSeconds };
}

function timerDurationFromText(text: string, unitMap: Record<string, number>): TimerDuration | null {
    const input = text.trim().replace(/[０-９]/g, digit => String(digit.charCodeAt(0) - 0xff10));
    // 「1分20秒〜2分半」は両端を独立に読む。「10〜15分」は従来の共通単位で読む。
    const bounds = input.split(/[-–—〜～]/);
    if (bounds.length === 2 && /\p{L}\s*$/u.test(bounds[0])) {
        const first = parseDurationTokens(bounds[0].trim(), unitMap);
        const last = parseDurationTokens(bounds[1].trim(), unitMap);
        return first && last ? normalizedDuration(first.minimumSeconds, last.maximumSeconds) : null;
    }
    if (bounds.length > 1 && input.includes('半')) return null;
    return parseDurationTokens(input, unitMap);
}

function parseDurationTokens(text: string, unitMap: Record<string, number>): TimerDuration | null {
    // 末尾の整数に付く「半」を展開する。小数や分数に重ねて付けた場合は無効。
    text = text.replace(/(^|[^\d./と\s])\s*(\d+)\s*(時間|分)\s*半$/u,
        (_, prefix, count, unit) => prefix + count + unit + (unit === '分' ? '30秒' : '30分'));
    const units = Object.keys(unitMap)
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp);
    if (units.length === 0) return null;

    // 部分一致で「約10分」などから都合のよい数字だけを取り出さない。
    const numberPattern = '(?:\\d+(?:と|\\s+)\\d+\\/\\d+|\\d+\\/\\d+|(?:\\d+(?:\\.\\d+)?|\\.\\d+))';
    const tokenPattern = new RegExp(
        `(${numberPattern})(?:\\s*[-–—〜～]\\s*(${numberPattern}))?\\s*(${units.join('|')})`,
        'gi',
    );

    let minimumSeconds = 0;
    let maximumSeconds = 0;
    let lastIndex = 0;
    let matched = false;
    for (const match of text.matchAll(tokenPattern)) {
        const index = match.index ?? 0;
        if (text.slice(lastIndex, index).trim() !== '') return null;

        const start = numberFromText(match[1]);
        const end = match[2] ? numberFromText(match[2]) : start;
        const multiplier = unitMap[match[3].toLowerCase()];
        if (start === null || end === null || multiplier === undefined) return null;

        minimumSeconds += Math.min(start, end) * multiplier;
        maximumSeconds += Math.max(start, end) * multiplier;
        lastIndex = index + match[0].length;
        matched = true;
    }

    if (!matched || text.slice(lastIndex).trim() !== '') return null;
    return normalizedDuration(minimumSeconds, maximumSeconds);
}

function numberFromText(value: string): number | null {
    const mixed = value.trim().match(/^(?:(\d+)(?:と|\s+))?(\d+)\/(\d+)$/);
    if (!mixed) return finiteNumber(value);

    const denominator = Number(mixed[3]);
    if (denominator === 0) return null;
    return Number(mixed[1] ?? 0) + Number(mixed[2]) / denominator;
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
