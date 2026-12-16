import { describe, it, expect } from 'vitest';
import { numericFromQuantity, formatJapaneseMeasure } from './quantityValue';

const regular = (n: number) => ({ value: { type: 'number', value: { type: 'regular', value: n } } });
const fraction = (whole: number, num: number, den: number) =>
    ({ value: { type: 'number', value: { type: 'fraction', value: { whole, num, den, err: 0 } } } });

describe('numericFromQuantity', () => {
    it('reads regular numbers (including decimals)', () => {
        expect(numericFromQuantity(regular(5.5))).toBe(5.5);
        expect(numericFromQuantity(regular(2))).toBe(2);
    });

    it('reads fractions', () => {
        expect(numericFromQuantity(fraction(0, 2, 3))).toBeCloseTo(0.6667, 4);
        expect(numericFromQuantity(fraction(0, 1, 8))).toBe(0.125);
        expect(numericFromQuantity(fraction(1, 1, 2))).toBe(1.5);
    });

    it('returns null for ranges, text, and missing quantities', () => {
        expect(numericFromQuantity({ value: { type: 'range', value: {} } })).toBeNull();
        expect(numericFromQuantity({ value: { type: 'text', value: 'a pinch' } })).toBeNull();
        expect(numericFromQuantity(null)).toBeNull();
        expect(numericFromQuantity(undefined)).toBeNull();
    });

    it('returns null for a zero denominator', () => {
        expect(numericFromQuantity(fraction(0, 1, 0))).toBeNull();
    });
});

describe('計量単位の表示', () => {
    it.each([
        [1.5, '大さじ', '大さじ1と1/2'],
        [1 / 3, '小さじ', '小さじ1/3'],
        [2.75, 'カップ', 'カップ2と3/4'],
        [0.333, 'カップ', 'カップ0.333'],
        [0.1 + 0.2, '小さじ', '小さじ3/10'],
        [2, '大さじ', '大さじ2'],
        [0, '大さじ', '大さじ0'],
    ] as const)('%s %s', (quantity, unit, expected) => {
        expect(formatJapaneseMeasure(quantity, unit)).toBe(expected);
    });

    it.each(['g', 'ml', '個', 'cup', null])('%s の表示規則は維持する', unit => {
        expect(formatJapaneseMeasure(1.5, unit)).toBeNull();
    });
});
