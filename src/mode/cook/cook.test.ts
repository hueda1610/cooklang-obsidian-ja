import { EditorState } from '@codemirror/state';
import { ensureSyntaxTree } from '@codemirror/language';
import { classHighlighter, type Highlighter, highlightTree } from '@lezer/highlight';
import { describe, expect, it } from 'vitest';

import { cooklang, cooklangHighlighter } from './cook';
import { cookHighlightRanges } from './highlightRanges';

type HighlightRange = {
    from: number;
    to: number;
    classes: string;
};

function highlightedRanges(doc: string, highlighter: Highlighter = classHighlighter): HighlightRange[] {
    const state = EditorState.create({ doc, extensions: [cooklang] });
    const tree = ensureSyntaxTree(state, doc.length, 1_000);

    expect(tree).not.toBeNull();

    const ranges: HighlightRange[] = [];
    highlightTree(tree!, highlighter, (from, to, classes) => {
        ranges.push({ from, to, classes });
    });
    return ranges;
}

describe('Cooklang syntax highlighting', () => {
    it.each([
        'Add @Möhre{200%g} to #Schüssel{} for ~rest{5%min}.',
        '---\nrecipe: true\n---\nAdd @rice.',
        '> Note\n\nAdd @rice.\n-- comment\n[- block\ncomment -]\n#pot',
        '>> title: Dinner\n>> servings: 2\nMix @rice{2%cup}.',
        '= First =\nAdd @rice{\n200%g} and ~timer{2%min}.\n= Second =\nServe.',
    ])('native decoration ranges match the existing language highlighter: %s', source => {
        expect(cookHighlightRanges(source)).toEqual(highlightedRanges(source, cooklangHighlighter));
    });

    it('ends note highlighting at the end of the line', () => {
        const doc = [
            '> Recommendation: 280 g per portion.',
            '',
            'Shape the dough in a #dough_box.',
            'Dust with @semolina and rest for ~hours.',
        ].join('\n');
        const ranges = highlightedRanges(doc);

        const noteEnd = doc.indexOf('\n');
        const noteRanges = ranges.filter(({ from }) => from < noteEnd);
        const rangesAfterNote = ranges.filter(({ from }) => from > noteEnd);

        expect(noteRanges).toHaveLength(1);
        expect(noteRanges[0]).toMatchObject({
            from: 0,
            to: noteEnd,
            classes: 'tok-comment',
        });
        expect(rangesAfterNote.some(({ classes }) => classes.includes('tok-comment'))).toBe(false);
        expect(rangesAfterNote.map(({ classes }) => classes)).toEqual([
            'tok-keyword',
            'tok-variableName',
            'tok-number',
        ]);
    });

    it('assigns stable plugin classes to Cooklang tokens', () => {
        const doc = [
            '---',
            'servings: 2',
            '---',
            'Add @flour{200%g} to a #bowl and wait for ~rest{5%min}.',
            '-- This is a comment.',
        ].join('\n');

        expect(highlightedRanges(doc, cooklangHighlighter).map(({ from, to, classes }) => ({
            text: doc.slice(from, to),
            classes,
        }))).toEqual([
            { text: '---', classes: 'cook-token-meta' },
            { text: 'servings: 2', classes: 'cook-token-meta' },
            { text: '---', classes: 'cook-token-meta' },
            { text: '@flour', classes: 'cook-token-ingredient' },
            { text: 'g', classes: 'cook-token-unit' },
            { text: '#bowl', classes: 'cook-token-cookware' },
            { text: '~rest', classes: 'cook-token-timer' },
            { text: 'min', classes: 'cook-token-unit' },
            { text: '-- This is a comment.', classes: 'cook-token-comment' },
        ]);
    });
});

it('日本語と標準記法が混在しても、原文上で名前と単位を区別する', () => {
    const doc = '🍳@肉{600g}に@砂糖{小さじ1/2}、@酢{大さじ1と1/2}と@水{5%ml}を加え~{10〜15分}煮て~蒸らし{1時間}。';
    const ranges = cookHighlightRanges(doc);
    expect(ranges.map(({ from, to }) => doc.slice(from, to))).toEqual([
        '@肉', 'g', '@砂糖', '小さじ', '@酢', '大さじ', '@水', 'ml', '~', '分', '~蒸らし', '時間',
    ]);
    expect(ranges.filter(({ classes }) => classes === 'cook-token-unit')
        .map(({ from, to }) => doc.slice(from, to))).toEqual(['g', '小さじ', '大さじ', 'ml', '分', '時間']);
});

it('コメント・メモ・不明な単位には材料の単位の色を付けない', () => {
    const doc = '> @小麦粉{1g}\n\\@酢{大さじ1} [- @塩{1g} -] @米{2合}と@湯{約3杯} -- ~{10分}';
    expect(cookHighlightRanges(doc).filter(({ classes }) => classes === 'cook-token-unit')
        .map(({ from, to }) => doc.slice(from, to))).toEqual(['合']);
});
