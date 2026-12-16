/** レシピと同じフォルダーにある画像を探す。 */

import { TFile } from 'obsidian';
import { recipeImageBasenames } from './recipeFiles';
import { getRecipeMainImage } from './recipeImages';

/** Cooklang の画像規約に沿った拡張子。https://cooklang.org/docs/spec/#adding-pictures */
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

/** ドットを除いた拡張子を大文字・小文字を区別せずに調べる。 */
export function isImageExtension(extension: string): boolean {
    return IMAGE_EXTENSIONS.includes(extension.toLowerCase());
}

/** 完成写真（例 curry.jpg）と、1から始まる手順画像（例 curry.1.jpg）を探す。 */
export function findRecipeImages(recipeFile: TFile | null): {
    mainImage: TFile | null;
    allImages: TFile[];
} {
    if (!recipeFile || !recipeFile.parent) {
        return { mainImage: null, allImages: [] };
    }

    const basenames = recipeImageBasenames(recipeFile.path);
    // 同じフォルダーで画像名の候補と一致するファイルを探す。
    const otherFiles = recipeFile.parent.children.filter(
        f => f instanceof TFile &&
            basenames.some(name => f.basename === name || f.basename.startsWith(name + '.')) &&
            f.name !== recipeFile.name
    ) as TFile[];

    // 対応する画像形式に絞り込む。
    const imageFiles = otherFiles.filter(f => isImageExtension(f.extension));

    // 拡張子を除く名前が完全一致する画像を完成写真にする。
    const mainImage = getRecipeMainImage(recipeFile.path, imageFiles);

    return {
        mainImage,
        allImages: imageFiles
    };
}
