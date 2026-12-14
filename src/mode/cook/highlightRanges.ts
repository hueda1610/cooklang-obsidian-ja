import { highlightTree } from '@lezer/highlight';
import { EditorState } from '@codemirror/state';
import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import { cooklang, cooklangHighlighter } from './cook';

export interface CookHighlightRange {
    from: number;
    to: number;
    classes: string;
}

/** 専用の構文木を作り、Obsidian の Markdown 構文木はそのまま使う。 */
export function cookHighlightRanges(source: string, language = cooklang): CookHighlightRange[] {
    const ranges: CookHighlightRange[] = [];
    // ホスト側の言語を変更せず、解析用の状態をここで作る。
    const state = EditorState.create({ doc: source, extensions: [language] });
    const tree = ensureSyntaxTree(state, source.length, 1000) ?? syntaxTree(state);
    highlightTree(tree, cooklangHighlighter, (from, to, classes) => {
        ranges.push({ from, to, classes });
    });
    return ranges;
}
