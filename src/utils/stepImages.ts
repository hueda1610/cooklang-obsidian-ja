/** 同じフォルダー内の「レシピ名.手順番号.拡張子」を使う。最初の手順は .1、完成写真には番号を付けない。 */
export interface ImageLike {
    basename: string;
    extension: string;
}

export function getRecipeStepImage<T extends ImageLike>(stepNumber: number, basenames: string[], images: T[]): T | null {
    for (const name of basenames) {
        const image = getStepImageFor(stepNumber, name, images);
        if (image) return image;
    }
    return null;
}

/** レシピ名に続く数値の接尾辞を取り出す。数字以外を含めば手順画像として扱わない。 */
export function extractStepNumber(imageBasename: string, recipeBasename: string): number | null {
    const prefix = recipeBasename + '.';
    if (!imageBasename.startsWith(prefix)) return null;
    const suffix = imageBasename.slice(prefix.length);
    if (!/^\d+$/.test(suffix)) return null;
    return parseInt(suffix, 10);
}

export function getStepImageFor<T extends ImageLike>(
    stepNumber: number,
    recipeBasename: string,
    images: T[],
): T | null {
    for (const image of images) {
        if (extractStepNumber(image.basename, recipeBasename) === stepNumber) {
            return image;
        }
    }
    return null;
}
