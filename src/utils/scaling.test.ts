import { describe, it, expect } from 'vitest';
import {
    parseServingsValue,
    computeReferenceScale,
    computeScale,
    clampServings,
    deriveServingsState,
} from './scaling';

describe('parseServingsValue', () => {
    it('accepts positive numbers', () => {
        expect(parseServingsValue(4)).toBe(4);
    });
    it('extracts a leading number from strings like "4 servings"', () => {
        expect(parseServingsValue('4 servings')).toBe(4);
        expect(parseServingsValue('  2.5 servings')).toBe(2.5);
    });
    it('defaults omitted servings to one', () => {
        expect(parseServingsValue(undefined)).toBe(1);
        expect(parseServingsValue(null)).toBe(1);
    });
    it('人数の範囲や分数の先頭だけを人数にしない', () => {
        expect(parseServingsValue('4人分')).toBe(4);
        expect(parseServingsValue('2〜4人分')).toBeNull();
        expect(parseServingsValue('2 - 4 servings')).toBeNull();
        expect(parseServingsValue('1/2人分')).toBeNull();
        expect(parseServingsValue(-1)).toBeNull();
    });
    it('rejects numbers that are not at the start', () => {
        expect(parseServingsValue('serves 6')).toBeNull();
    });
    it('returns null for non-positive or non-numeric metadata', () => {
        expect(parseServingsValue(0)).toBeNull();
        expect(parseServingsValue('a lot')).toBeNull();
    });
});

describe('computeScale', () => {
    it('divides target by base', () => {
        expect(computeScale(8, 4)).toBe(2);
        expect(computeScale(2, 4)).toBe(0.5);
    });
    it('returns 1 when base is non-positive', () => {
        expect(computeScale(8, 0)).toBe(1);
    });
});

describe('computeReferenceScale', () => {
    it('uses a unitless quantity as a direct multiplier', () => {
        expect(computeReferenceScale({ quantity: 2, unit: null }, 4, '500%ml')).toBe(2);
    });

    it('targets the referenced recipe servings', () => {
        expect(computeReferenceScale({ quantity: 4, unit: 'servings' }, 2, null)).toBe(2);
    });

    it('targets a matching yield unit', () => {
        expect(computeReferenceScale({ quantity: 150, unit: 'ml' }, 2, '500%ml')).toBe(0.3);
    });

    it('does not apply yield scaling when units differ', () => {
        expect(computeReferenceScale({ quantity: 150, unit: 'g' }, 2, '500%ml')).toBe(1);
    });
});

describe('clampServings', () => {
    it('preserves fractions and clamps to [1, 1000]', () => {
        expect(clampServings(3.6)).toBe(3.6);
        expect(clampServings(0)).toBe(1);
        expect(clampServings(99999)).toBe(1000);
    });
});

describe('deriveServingsState', () => {
    it('displays base * scale, not base * scale^2', () => {
        // #83 の回帰防止。倍率適用前の人数を基準にする。
        expect(deriveServingsState(1, 4)).toEqual({ baseServings: 1, displayServings: 4 });
        expect(deriveServingsState(1, 1)).toEqual({ baseServings: 1, displayServings: 1 });
        expect(deriveServingsState(2, 3)).toEqual({ baseServings: 2, displayServings: 6 });
    });

    it('preserves fractional servings and clamps the display to a positive value', () => {
        expect(deriveServingsState(3, 0.5)).toEqual({ baseServings: 3, displayServings: 1.5 });
        expect(deriveServingsState(1, 0.1)).toEqual({ baseServings: 1, displayServings: 1 });
    });

    it('returns nulls when there is no numeric base', () => {
        expect(deriveServingsState(null, 4)).toEqual({ baseServings: null, displayServings: null });
    });

    it('every integer serving target round-trips through computeScale', () => {
        // 増減ボタンで指定した人数が飛ばされずに表示されることを確かめる。
        const base = 1;
        for (let target = 1; target <= 12; target++) {
            const scale = computeScale(target, base);
            expect(deriveServingsState(base, scale).displayServings).toBe(target);
        }
    });
});

it('複数の出来上がり量から参照と同じ単位を選ぶ', () => {
    expect(computeReferenceScale({ quantity: 175, unit: 'g' }, 2, ['500%ml', '350%g'])).toBe(0.5);
});
