import { describe, expect, it } from 'vitest';
import {
    createUnitMap,
    DEFAULT_HOURS_LABELS,
    DEFAULT_MINUTES_LABELS,
    DEFAULT_SECONDS_LABELS,
    formatTimerDuration,
    formatTime,
    timerUnitMap,
    timerRangeMidpoint,
    timerRangeStep,
    timerDurationFromQuantity,
} from './timeFormatters';

const units = createUnitMap(
    DEFAULT_MINUTES_LABELS,
    DEFAULT_HOURS_LABELS,
    DEFAULT_SECONDS_LABELS,
);

function regular(value: number, unit: string) {
    return {
        value: { type: 'number', value: { type: 'regular', value } },
        unit,
    };
}

function text(value: string) {
    return { value: { type: 'text', value }, unit: null };
}

describe('timerDurationFromQuantity', () => {
    it.each([
        ['seconds', 2],
        ['s', 2],
        ['minutes', 120],
        ['m', 120],
        ['hours', 7200],
        ['h', 7200],
    ])('converts structured %s values', (unit, seconds) => {
        expect(timerDurationFromQuantity(regular(2, unit), units)).toEqual({
            minimumSeconds: seconds,
            maximumSeconds: seconds,
        });
    });

    it.each([
        ['30s', 30],
        ['5m', 300],
        ['2h', 7200],
        ['1h 30m 5s', 5405],
    ])('converts compact %s values', (value, seconds) => {
        expect(timerDurationFromQuantity(text(value), units)).toEqual({
            minimumSeconds: seconds,
            maximumSeconds: seconds,
        });
    });

    it('converts structured fractional values', () => {
        const quantity = {
            value: {
                type: 'number',
                value: { type: 'fraction', value: { whole: 0, num: 1, den: 2 } },
            },
            unit: 'h',
        };
        expect(timerDurationFromQuantity(quantity, units)).toEqual({
            minimumSeconds: 1800,
            maximumSeconds: 1800,
        });
    });

    it('retains both bounds of structured and compact ranges', () => {
        const structured = {
            value: {
                type: 'range',
                value: {
                    start: { type: 'regular', value: 10 },
                    end: { type: 'regular', value: 15 },
                },
            },
            unit: 'min',
        };
        const expected = { minimumSeconds: 600, maximumSeconds: 900 };
        expect(timerDurationFromQuantity(structured, units)).toEqual(expected);
        expect(timerDurationFromQuantity(text('10-15m'), units)).toEqual(expected);
        expect(formatTimerDuration(expected)).toBe('10〜15分');
    });

    it('rejects text that is not entirely a supported duration', () => {
        expect(timerDurationFromQuantity(text('until golden'), units)).toBeNull();
        expect(timerDurationFromQuantity(text('5fortnights'), units)).toBeNull();
        expect(timerDurationFromQuantity(text('5m later'), units)).toBeNull();
    });

    it('matches configured labels case-insensitively', () => {
        const localized = createUnitMap('minuto', 'hora', 'segundo');
        expect(timerDurationFromQuantity(text('1HORA 2MINUTO 3SEGUNDO'), localized))
            .toEqual({ minimumSeconds: 3723, maximumSeconds: 3723 });
    });
});

describe('timerRangeStep', () => {
    it('uses minute steps when both bounds are whole minutes', () => {
        expect(timerRangeStep({ minimumSeconds: 600, maximumSeconds: 900 })).toBe(60);
    });

    it('uses second steps when either bound includes seconds', () => {
        expect(timerRangeStep({ minimumSeconds: 30, maximumSeconds: 90 })).toBe(1);
        expect(timerRangeStep({ minimumSeconds: 60, maximumSeconds: 90 })).toBe(1);
    });
});

describe('timerRangeMidpoint', () => {
    it('selects a step-aligned value near the middle of the range', () => {
        expect(timerRangeMidpoint({ minimumSeconds: 60, maximumSeconds: 180 })).toBe(120);
        expect(timerRangeMidpoint({ minimumSeconds: 600, maximumSeconds: 900 })).toBe(780);
        expect(timerRangeMidpoint({ minimumSeconds: 30, maximumSeconds: 91 })).toBe(61);
    });
});

describe('日本語の時間', () => {
    const map = timerUnitMap({ minutesLabel: 'ふん、ぷん', secondsLabel: 'min' });

    it.each([
        ['10分〜15分', 600, 900, '10〜15分'],
        ['３分半', 210, 210, '3分30秒'],
        ['1時間半', 5400, 5400, '1時間30分'],
        ['1時間2分半', 3750, 3750, '1時間2分30秒'],
        ['1分20秒〜2分40秒', 80, 160, '1分20秒〜2分40秒'],
        ['3分半 ～ 4分', 210, 240, '3分30秒〜4分'],
        ['1分半-45秒', 45, 90, '45秒〜1分30秒'],
        ['10分', 600, 600, '10分'],
        ['1時間30分20秒', 5420, 5420, '1時間30分20秒'],
        ['1と1/2時間', 5400, 5400, '1時間30分'],
        ['15〜10分', 600, 900, '10〜15分'],
        ['1～2時間', 3600, 7200, '1〜2時間'],
        ['10〜30秒', 10, 30, '10〜30秒'],
        ['30〜90秒', 30, 90, '30秒〜1分30秒'],
        ['5ぷん', 300, 300, '5分'],
        ['10min', 600, 600, '10分'],
    ] as const)('%s の両端を秒数で保持する', (value, minimumSeconds, maximumSeconds, display) => {
        const duration = timerDurationFromQuantity(text(value), map);
        expect(duration).toEqual({ minimumSeconds, maximumSeconds });
        expect(formatTimerDuration(duration!)).toBe(display);
    });

    it.each(['約10分', '10分ほど', '1/0時間', '0分', '1〜分', '1.2.3秒', '10〜15', '1分半〜', '1〜2分半', '1分半半', '1.5分半', '約1分半〜2分', '1分〜2分〜3分'])(
        '全体を解釈できないか時間が無効なら開始しない（%s）', value => {
            expect(timerDurationFromQuantity(text(value), map)).toBeNull();
        },
    );

    it('別に単位を指定した範囲は解釈し、二重の単位は拒否する', () => {
        expect(timerDurationFromQuantity({ ...text('10〜15'), unit: '分' }, map))
            .toEqual({ minimumSeconds: 600, maximumSeconds: 900 });
        for (const unit of ['h', 'g', '分']) {
            expect(timerDurationFromQuantity({ ...text('10分'), unit }, map)).toBeNull();
        }
    });

    it('動作中の残り時間には秒または時計形式を使う', () => {
        expect(formatTime(45)).toBe('45秒');
        expect(formatTime(600)).toBe('10:00');
        expect(formatTime(3601)).toBe('1:00:01');
    });
});
