/** Cooklang のレシピ集の起点は保管庫のルート。参照名とパス要素からファイルを探す。 */

/** 例として @./Components/Beans は保管庫直下の Components/Beans.cook を指す。 */
export function resolveReferencePath(
    recipesRoot: string,
    components: string[],
    name: string,
): string {
    return resolveReferenceBasePath(recipesRoot, components, name) + '.cook';
}

/** 検索順は .cook、真偽値の recipe: true が付いた .md、識別子不要の .cook.md。 */
export function resolveReferenceCandidatePaths(
    recipesRoot: string,
    components: string[],
    name: string,
): [cookPath: string, markdownPath: string, cookMarkdownPath: string] {
    const basePath = resolveReferenceBasePath(recipesRoot, components, name);
    return [basePath + '.cook', basePath + '.md', basePath + '.cook.md'];
}

function resolveReferenceBasePath(
    recipesRoot: string,
    components: string[],
    name: string,
): string {
    const segments = recipesRoot ? recipesRoot.split('/').filter(Boolean) : [];

    for (const component of components) {
        if (component === '' || component === '.') continue;
        if (component === '..') {
            segments.pop();
        } else {
            segments.push(component);
        }
    }
    segments.push(name);

    return segments.join('/');
}
