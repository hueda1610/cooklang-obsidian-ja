interface TemplateField<T> {
    enabled: boolean;
    value: T;
}

export interface RecipeTemplate {
    title: TemplateField<string>;
    servings: TemplateField<number | null>;
    tags: TemplateField<string[]>;
    image: TemplateField<string>;
    done: TemplateField<boolean>;
}

export function defaultRecipeTemplate(): RecipeTemplate {
    return {
        title: { enabled: true, value: '' },
        servings: { enabled: true, value: null },
        tags: { enabled: true, value: [] },
        image: { enabled: true, value: '' },
        done: { enabled: true, value: false },
    };
}

/** 人数の変更欄と同じ範囲で、Cooklang が受け取れる正の整数だけを許す。 */
export function isValidServings(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 1000;
}

export function parseTemplateTags(value: string): string[] {
    return value.split(/[,、，]/).map(tag => tag.trim()).filter(Boolean);
}

/** 旧設定や一部が欠けた設定でも、有効な値と項目ごとの選択を個別に復元する。 */
export function loadRecipeTemplate(data: unknown): RecipeTemplate {
    const template = defaultRecipeTemplate();
    if (!data || typeof data !== 'object') return template;

    for (const key of Object.keys(template) as (keyof RecipeTemplate)[]) {
        const field = (data as Record<string, unknown>)[key];
        if (!field || typeof field !== 'object') continue;
        const { enabled, value } = field as Record<string, unknown>;
        if (typeof enabled === 'boolean') template[key].enabled = enabled;
        switch (key) {
            case 'title':
            case 'image':
                if (typeof value === 'string') template[key].value = value;
                break;
            case 'servings':
                if (isValidServings(value)) template.servings.value = value;
                break;
            case 'tags':
                if (Array.isArray(value) && value.every(tag => typeof tag === 'string')) {
                    template.tags.value = [...value];
                }
                break;
            case 'done':
                if (typeof value === 'boolean') template.done.value = value;
                break;
        }
    }
    return template;
}
