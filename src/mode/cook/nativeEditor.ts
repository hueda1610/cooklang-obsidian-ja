import { Decoration, EditorView, ViewPlugin, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { editorInfoField, parseYaml } from 'obsidian';
import { isRecipeSource } from '../../utils/recipeSource';
import { cookHighlightRanges } from './highlightRanges';

import { createCookLanguage } from './cook';
import { defaultUnits, ingredientUnits } from '../../utils/japaneseQuantities';

export function nativeCookEditor(onEligibilityChange: () => void, units = () => defaultUnits) {
    let current: string | undefined;
    let language: ReturnType<typeof createCookLanguage>;
    return ViewPlugin.fromClass(class {
        decorations: DecorationSet = Decoration.none;
        cookware: DecorationSet = Decoration.none;
        private path = '';
        private lastUnits?: string;
        private eligible = false;

        constructor(view: EditorView) { this.refresh(view); }

        update(update: ViewUpdate): void {
            const path = update.state.field(editorInfoField, false)?.file?.path ?? '';
            if (update.docChanged || path !== this.path || this.lastUnits !== units()) this.refresh(update.view);
        }

        private refresh(view: EditorView): void {
            const path = view.state.field(editorInfoField, false)?.file?.path ?? '';
            const source = view.state.doc.toString();
            const eligible = isRecipeSource(path, source, parseYaml);
            if (path !== this.path || eligible !== this.eligible) onEligibilityChange();
            this.path = path;
            this.eligible = eligible;
            this.lastUnits = units();
            if (current !== this.lastUnits) {
                current = this.lastUnits;
                language = createCookLanguage(ingredientUnits(current));
            }
            const ranges = eligible ? cookHighlightRanges(source, language) : [];
            this.decorations = Decoration.set(ranges.map(({ from, to, classes }) =>
                Decoration.mark({ class: classes }).range(from, to)));
            // タグの優先度にかかわらずその外側を囲み、調理器具の中だけタグの装飾を解除する。
            this.cookware = Decoration.set(ranges
                .filter(({ classes }) => classes.split(' ').includes('cook-token-cookware'))
                .map(({ from, to }) => Decoration.mark({ class: 'cook-source-cookware' }).range(from, to)));
        }
    }, {
        decorations: plugin => plugin.decorations,
        provide: plugin => EditorView.outerDecorations.of(view => view.plugin(plugin)?.cookware ?? Decoration.none),
    });
}
