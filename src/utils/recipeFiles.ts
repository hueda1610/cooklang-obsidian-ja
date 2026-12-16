import { defaultRecipeTemplate, type RecipeTemplate } from './recipeTemplate';

export type RecipeFormat = 'cook' | 'cook.md' | 'md';

export const RECIPE_FORMATS: RecipeFormat[] = ['cook', 'cook.md', 'md'];

export function recipeFormat(path: string): RecipeFormat | null {
    if (path.endsWith('.cook.md')) return 'cook.md';
    if (path.endsWith('.cook')) return 'cook';
    if (path.endsWith('.md')) return 'md';
    return null;
}

export function isRecipeFile(path: string, frontmatter?: unknown): boolean {
    const format = recipeFormat(path);
    return format === 'cook' || format === 'cook.md'
        || (format === 'md' && !!frontmatter && typeof frontmatter === 'object'
            && 'recipe' in frontmatter && frontmatter.recipe === true);
}

export function recipeStem(path: string): string {
    const format = recipeFormat(path);
    return format ? path.slice(0, -(format.length + 1)) : path;
}

export function recipeName(path: string): string {
    return recipeStem(path).split('/').pop() ?? '';
}

export function recipeConversionPath(path: string, target: RecipeFormat): string {
    return `${recipeStem(path)}.${target}`;
}

export function newRecipeContent(format: RecipeFormat, template: RecipeTemplate = defaultRecipeTemplate()): string {
    const lines = format === 'cook' ? [] : ['recipe: true'];
    // 各値は YAML で有効な JSON の表記を使う。タグや文字列が真偽値・日付などに化けず、
    // 文字列中の改行や引用符が別のプロパティを作ることもない。未指定の人数は空欄（null）。
    for (const key of Object.keys(template) as (keyof RecipeTemplate)[]) {
        const { enabled, value } = template[key];
        if (!enabled) continue;
        if ((key === 'yield' || key === 'diet') && typeof value === 'string') {
            const items = value.split(/[,、，]/).map(item => item.trim()).filter(Boolean);
            if (items.length > 1) {
                lines.push(`${key}: ${JSON.stringify(items)}`);
                continue;
            }
        }
        lines.push(value === null ? `${key}:` : `${key}: ${JSON.stringify(value)}`);
    }
    return lines.length ? `---\n${lines.join('\n')}\n---\n\n` : '';
}

/** 通常の画像名を優先し、変換後も旧 .cook.md 用の画像名を探す。 */
export function recipeImageBasenames(path: string): string[] {
    const name = recipeName(path);
    return [name, `${name}.cook`];
}

export class RecipeConversionError extends Error {}

export interface YamlCodec {
    parse(source: string): unknown;
    stringify(value: Record<string, unknown>): string;
}

/** 変換対象は YAML のみ。Cooklang 本文には一切手を加えない。 */
export function convertRecipeContent(source: string, target: RecipeFormat, yaml: YamlCodec): string {
    const opening = /^(\uFEFF)?---[ \t]*\r?\n/.exec(source);
    const bom = source.startsWith('\uFEFF') ? '\uFEFF' : '';
    let metadata: Record<string, unknown> = {};
    let body = source.slice(bom.length);
    if (opening) {
        const rest = source.slice(opening[0].length);
        const closing = /^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m.exec(rest);
        if (!closing) throw new RecipeConversionError('YAML フロントマターの終了記号がありません。');
        let parsed: unknown;
        try {
            parsed = yaml.parse(rest.slice(0, closing.index));
        } catch {
            throw new RecipeConversionError('YAML フロントマターの書式を確認してください。');
        }
        if (parsed != null && (typeof parsed !== 'object' || Array.isArray(parsed))) {
            throw new RecipeConversionError('YAML フロントマターにはプロパティ名と値の組を指定してください。');
        }
        metadata = (parsed ?? {}) as Record<string, unknown>;
        body = rest.slice(closing.index + closing[0].length);
    }
    if (target === 'cook' || metadata.recipe === true) return source;

    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    const frontmatter = yaml.stringify({ ...metadata, recipe: true }).trimEnd().replace(/\r?\n/g, newline);
    return `${bom}---${newline}${frontmatter}${newline}---${newline}${body}`;
}
