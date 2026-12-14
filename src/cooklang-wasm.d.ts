/// <reference types="@cooklang/cooklang/pkg-types" />

// 公開 API の parse_ast は低レベルのバインディング用型定義から漏れている。
declare module '@cooklang/cooklang/pkg/cooklang_wasm_bg.js' {
    interface Parser {
        parse_ast(input: string, json: boolean): { value: string; free(): void };
    }
}
