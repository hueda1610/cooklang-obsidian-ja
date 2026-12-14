/// <reference lib="es2022.intl" />
import type { TextRange } from './recipePdfModel';

export const bidi = /[\p{Script=Arabic}\p{Script=Hebrew}]/u;
export const textDirection = (text: string) => bidi.test(text.match(/\p{Letter}/u)?.[0] ?? '') ? 'rtl' : 'ltr';

// 強調と双方向表示に使う元の位置を保持する。長い語は書記素の境界でのみ折り返す。
export function lineRanges(text: string, width: number, measure: (a: number, b: number) => number, phrases: TextRange[] = []) {
    const lines: TextRange[] = [];
    function append(start: number, end: number) {
        const last = lines[lines.length - 1];
        if (last && !text.slice(last[1], start).includes('\n') && measure(last[0], end) <= width) last[1] = end;
        else lines.push([start, end]);
    }
    for (const { index, 0: word } of text.matchAll(/\S+/gu)) {
        if (index < (lines[lines.length - 1]?.[1] ?? 0)) continue;
        const end = phrases.find(([start]) => start === index)?.[1];
        const phraseEnd = end && end + /^\S*/u.exec(text.slice(end))![0].length;
        if (phraseEnd && measure(index, phraseEnd) <= width) append(index, phraseEnd);
        else if (measure(index, index + word.length) <= width) append(index, index + word.length);
        else for (const part of new Intl.Segmenter().segment(word)) {
            const start = index + part.index;
            if (start < (lines[lines.length - 1]?.[1] ?? 0)) continue;
            // 空白のない和文にある「10〜15分」などを、行に収まる限り分割しない。
            const timerEnd = phrases.find(([a]) => a === start)?.[1];
            let stop = timerEnd && measure(start, timerEnd) <= width ? timerEnd : start + part.segment.length;
            const closing = /^[、。）」』！？]+/u.exec(text.slice(stop))?.[0];
            if (closing && measure(start, stop + closing.length) <= width) stop += closing.length;
            append(start, stop);
        }
    }
    return lines;
}
