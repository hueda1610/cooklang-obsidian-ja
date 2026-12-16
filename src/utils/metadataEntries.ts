import type { CooklangRecipe } from '@cooklang/cooklang';
import { buildMetaPills, type PillKind } from './heroModel';
import { getRecipeImageUrls } from './recipeImages';

export interface MetadataEntry {
    key: string;
    value: string;
}

const PILL_KEYS: Partial<Record<string, PillKind>> = {
    servings: 'servings',
    tags: 'tag',
    source: 'source',
    author: 'author',
    difficulty: 'difficulty',
    course: 'course',
    cuisine: 'cuisine',
    diet: 'diet',
};

function hasText(value: unknown): boolean {
    return value != null && String(value).trim().length > 0;
}

function hasTimePart(recipe: CooklangRecipe, part: 'prep_time' | 'cook_time'): boolean {
    if (!recipe.time || typeof recipe.time !== 'object') return false;
    return recipe.time[part] != null;
}

/** プロパティ名の大文字・小文字を区別し、見出しと重複する表示だけを除く。 */
function isHandledMetadataKey(
    recipe: CooklangRecipe,
    key: string,
    pillKinds: ReadonlySet<PillKind>,
): boolean {
    if (key === 'title') return hasText(recipe.title);
    if (key === 'description') return hasText(recipe.description);
    if (key === 'time') {
        return pillKinds.has('time') && (recipe.time == null || typeof recipe.time === 'number');
    }
    if (key === 'prep time') return pillKinds.has('time') && hasTimePart(recipe, 'prep_time');
    if (key === 'cook time') return pillKinds.has('time') && hasTimePart(recipe, 'cook_time');
    if (key === 'image') return getRecipeImageUrls(recipe.images).length > 0;

    const pillKind = PILL_KEYS[key];
    return pillKind !== undefined && pillKinds.has(pillKind);
}

const labels = new Map(Object.entries({
    locale: '言語・地域', title: 'タイトル', description: '説明', servings: '人数', time: '所要時間',
    'prep time': '準備時間', 'cook time': '調理時間', tags: 'タグ', image: '画像',
    done: '完了状態', source: '出典', author: '作者', difficulty: '難易度',
    course: 'コース', cuisine: '料理の種類', diet: '食事制限', yield: '出来上がり量',
}));

/** 表示名だけを置換し、未知のキーや利用者が入力した値を変更しない。 */
export function metadataLabel(key: string): string {
    return labels.get(key) ?? key;
}

export function getAdditionalMetadata(recipe: CooklangRecipe): MetadataEntry[] {
    const pillKinds = new Set(buildMetaPills(recipe, null).map(pill => pill.kind));
    const entries: MetadataEntry[] = [];
    for (const [key, value] of recipe.rawMetadata) {
        if (key === 'recipe' && value === true) continue;
        if (['title', 'image', 'servings'].includes(key) && !hasText(value)) continue;
        if (key === 'tags' && Array.isArray(value) && !value.length) continue;
        if (isHandledMetadataKey(recipe, key, pillKinds)) continue;
        const text = key === 'done' && typeof value === 'boolean'
            ? (value ? '完了' : '未完了')
            : String(value);
        entries.push({ key, value: text });
    }
    return entries;
}
