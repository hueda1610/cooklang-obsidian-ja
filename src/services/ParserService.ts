import type { CooklangRecipe } from '@cooklang/cooklang';
import * as wasmBindings from '@cooklang/cooklang/pkg/cooklang_wasm_bg.js';
import { default as wasmbin } from '@cooklang/cooklang/pkg/cooklang_wasm_bg.wasm';
import { CooklangRecipe as CooklangRecipeClass } from '@cooklang/cooklang';
import { prepareRecipeForParser } from '../utils/japaneseQuantities';

interface Parser {
    parse: (input: string, scale?: number | null, units?: string[]) => [CooklangRecipe, string];
    units: boolean;
    extensions: number;
}

/** WASM の状態は全ビューで共有するため、初期化とパーサーの生成を一度だけ行う。 */
class ParserService {
    private static instance: ParserService;
    private wasmInitPromise: Promise<void> | null = null;
    private parser: Parser | null = null;

    private constructor() {}

    public static getInstance(): ParserService {
        if (!ParserService.instance) {
            ParserService.instance = new ParserService();
        }
        return ParserService.instance;
    }

    /** 初期化中に呼ばれた場合も、先に始まった処理の完了を待つ。 */
    public async initialize(): Promise<void> {
        if (this.wasmInitPromise) {
            return this.wasmInitPromise;
        }

        this.wasmInitPromise = (async () => {
            try {
                let wasmModule;
                if (typeof wasmbin === 'function') {
                    wasmModule = await wasmbin();
                } else {
                    wasmModule = wasmbin;
                }

                // wasm-bindgen の生成する関数名は版によって変わるため、名前空間ごと渡す。
                const imports = {
                    './cooklang_wasm_bg.js': wasmBindings as unknown as WebAssembly.ModuleImports
                };

                // Module を渡す場合はインスタンスが直接返る。
                const wasmInstance = await WebAssembly.instantiate(wasmModule, imports) as unknown as WebAssembly.Instance;
                wasmBindings.__wbg_set_wasm(wasmInstance.exports);

                // 新旧 wasm-bindgen の初期化手順に対応する。
                const wasmExports = wasmInstance.exports;
                if (typeof wasmExports.__wbindgen_start === 'function') {
                    wasmExports.__wbindgen_start();
                } else {
                    const legacyInitExternrefTable = Reflect.get(
                        wasmBindings,
                        '__wbindgen_init_externref_table'
                    );
                    if (typeof legacyInitExternrefTable === 'function') {
                        legacyInitExternrefTable();
                    }
                }

                const rawParser = new wasmBindings.Parser();
                this.parser = {
                    parse: (input: string, scale?: number | null, units?: string[]) => {
                        const raw = rawParser.parse(prepareRecipeForParser(input, rawParser, units), scale);
                        return [
                            new CooklangRecipeClass(
                                raw,
                                rawParser.group_ingredients(raw),
                                rawParser.group_cookware(raw)
                            ),
                            raw.report
                        ];
                    },
                    set units(value: boolean) {
                        rawParser.load_units = value;
                    },
                    get units(): boolean {
                        return rawParser.load_units;
                    },
                    set extensions(value: number) {
                        rawParser.extensions = value;
                    },
                    get extensions(): number {
                        return rawParser.extensions;
                    }
                };
            } catch (error) {
                console.error('Cooklang パーサーの初期化に失敗しました。', error);
                this.wasmInitPromise = null; // 失敗した場合は再試行を許す。
                throw new Error('Cooklang パーサーを読み込めませんでした。');
            }
        })();

        return this.wasmInitPromise;
    }

    /** レシピとパーサーの診断情報を返す。倍率を省略した場合は元の分量で解析する。 */
    public parse(content: string, scale?: number | null, units?: string[]): [CooklangRecipe, string] {
        if (!this.parser) {
            throw new Error('Cooklang パーサーの初期化が完了していません。');
        }
        return this.parser.parse(content, scale, units);
    }

    public isReady(): boolean {
        return this.parser !== null;
    }

    public getParser(): Parser | null {
        return this.parser;
    }
}

export const parserService = ParserService.getInstance();
