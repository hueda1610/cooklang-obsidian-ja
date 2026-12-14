import { RecipeConversionError, convertRecipeContent, recipeConversionPath, type RecipeFormat, type YamlCodec } from '../utils/recipeFiles';

export interface ConversionHost {
    path(): string;
    exists(path: string): boolean;
    save(): Promise<void>;
    read(): Promise<string>;
    process(update: (current: string) => string): Promise<void>;
    synchronize(previous: string, next: string): Promise<void>;
    rename(path: string): Promise<void>;
    refreshMetadata(): Promise<void>;
}

/** 保存失敗や同時編集をテストできるように、保管庫の操作を外部から渡す。 */
export async function convertRecipe(host: ConversionHost, target: RecipeFormat, yaml: YamlCodec): Promise<void> {
    const originalPath = host.path();
    const destination = recipeConversionPath(originalPath, target);
    if (originalPath === destination) return;
    if (host.exists(destination)) throw new RecipeConversionError(`「${destination}」にはすでにファイルがあります。`);
    await host.save();
    const source = await host.read();
    const converted = convertRecipeContent(source, target, yaml);
    if (host.path() !== originalPath) throw new RecipeConversionError('変換中にレシピの名前が変わりました。やり直してください。');
    if (host.exists(destination)) throw new RecipeConversionError(`「${destination}」にはすでにファイルがあります。`);
    if (converted !== source) {
        await host.process(current => {
            if (current !== source) throw new RecipeConversionError('変換中にレシピの内容が変わりました。やり直してください。');
            return converted;
        });
        // 開いているエディタが古いプロパティを再保存しないようにする。
        await host.synchronize(source, converted);
    }
    // 別のエディタで変更されている可能性があるため、失敗時も書き戻さない。
    if (host.path() !== originalPath) throw new RecipeConversionError('変換中にレシピの名前が変わりました。');
    if (host.exists(destination)) throw new RecipeConversionError(`「${destination}」にはすでにファイルがあります。`);
    await host.rename(destination);
    // 拡張子の変更だけでは Markdown の解析が始まらない場合があるため、改名後に再解析を促す。
    if (target !== 'cook') {
        if (host.path() !== destination) throw new RecipeConversionError('変換中にレシピの名前が変わりました。');
        await host.refreshMetadata();
    }
}

export interface RecipeBuffer {
    read(): string;
    replace(content: string): void | Promise<void>;
}

export async function synchronizeRecipeBuffers(buffers: RecipeBuffer[], previous: string, next: string): Promise<void> {
    for (const buffer of buffers) {
        const content = buffer.read();
        if (content !== previous && content !== next) {
            throw new RecipeConversionError('変換中にエディタの内容が変わりました。変更を保存してからやり直してください。');
        }
    }
    for (const buffer of buffers) {
        const content = buffer.read();
        if (content === next) continue;
        if (content !== previous) throw new RecipeConversionError('変換中にエディタの内容が変わりました。やり直してください。');
        await buffer.replace(next);
    }
}
