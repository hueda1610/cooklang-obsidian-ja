import type { CooklangRecipe } from '@cooklang/cooklang';
import type { CooklangSettings } from './cooklangSettings';
import { getSafeExternalUrl } from './urlValidators';
import { createUnitMap, formatDurationSeconds, formatTimerDuration, timerDurationFromQuantity } from './timeFormatters';

export type PillKind =
    | 'time' | 'servings' | 'difficulty' | 'source' | 'author'
    | 'course' | 'cuisine' | 'diet' | 'tag';

export interface MetaPill {
    kind: PillKind;
    /** 項目のアイコン。タグの場合は空文字列。 */
    icon: string;
    text: string;
    /** 外部リンクとして表示する場合の URL。 */
    url?: string;
}

export function formatDuration(minutes: number): string {
    return formatDurationSeconds(Math.round(minutes * 60));
}

/** 数値は分単位。準備と調理に分かれている場合は合計する。 */
function recipeTimeLabel(recipe: CooklangRecipe): string | null {
    const time = recipe.time;
    if (typeof time === 'number') return time > 0 ? formatDuration(time) : null;
    if (time && typeof time === 'object') {
        const sum = (time.prep_time ?? 0) + (time.cook_time ?? 0);
        return sum > 0 ? formatDuration(sum) : null;
    }
    // 標準パーサーが扱わない「1時間30分」などは、時間と単位をすべて読めたときだけ使う。
    const raw = recipe.rawMetadata?.get('time');
    if (typeof raw !== 'string') return null;
    const duration = timerDurationFromQuantity({ value: { type: 'text', value: raw } }, createUnitMap());
    return duration && formatTimerDuration(duration);
}

function asText(value: unknown): string | null {
    if (value == null) return null;
    const s = String(value).trim();
    return s.length ? s : null;
}

/** 人数を変更したときは、レシピの元の人数より画面上の人数を優先する。 */
export function buildMetaPills(
    recipe: CooklangRecipe,
    displayServings: number | null,
    settings: Partial<Pick<CooklangSettings, 'showTotalTime' | 'servingsLabel'>> = {},
): MetaPill[] {
    const pills: MetaPill[] = [];

    const time = settings.showTotalTime === false ? null : recipeTimeLabel(recipe);
    if (time) pills.push({ kind: 'time', icon: '⏱', text: time });

    const servingsText = displayServings != null
        ? String(displayServings)
        : asText(recipe.servings);
    if (servingsText) {
        const n = Number(servingsText);
        const label = Number.isFinite(n)
            ? `${servingsText}${settings.servingsLabel || '人分'}`
            : servingsText;
        pills.push({ kind: 'servings', icon: '🍽', text: label });
    }

    const difficulty = asText(recipe.difficulty);
    if (difficulty) pills.push({ kind: 'difficulty', icon: '🔥', text: difficulty });

    const course = asText(recipe.course);
    if (course) pills.push({ kind: 'course', icon: '🍴', text: course });

    const cuisine = asText(recipe.cuisine);
    if (cuisine) pills.push({ kind: 'cuisine', icon: '🌍', text: cuisine });

    const diet = asText(recipe.diet);
    if (diet) pills.push({ kind: 'diet', icon: '🌱', text: diet });

    if (recipe.author) {
        const text = recipe.author.name ?? recipe.author.url ?? null;
        if (text) {
            const url = getSafeExternalUrl(recipe.author.url);
            pills.push({ kind: 'author', icon: '✍', text, ...(url ? { url } : {}) });
        }
    }

    if (recipe.source) {
        const text = recipe.source.name ?? recipe.source.url ?? null;
        if (text) {
            const url = getSafeExternalUrl(recipe.source.url);
            pills.push({ kind: 'source', icon: '↗', text, ...(url ? { url } : {}) });
        }
    }

    if (recipe.tags) {
        for (const tag of recipe.tags) {
            const t = asText(tag);
            if (t) pills.push({ kind: 'tag', icon: '', text: `#${t}` });
        }
    }

    return pills;
}
