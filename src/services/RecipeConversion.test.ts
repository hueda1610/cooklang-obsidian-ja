import { describe, expect, it, vi } from 'vitest';
import { convertRecipe, synchronizeRecipeBuffers } from './RecipeConversion';

function setup(source = 'Mix @rice{}.') {
    const state = { path: 'Dinner.cook', source };
    const host = {
        path: () => state.path,
        exists: vi.fn(() => false),
        save: vi.fn(async () => {}),
        read: vi.fn(async () => state.source),
        process: vi.fn(async (update: (text: string) => string) => { state.source = update(state.source); }),
        synchronize: vi.fn(async () => {}),
        rename: vi.fn(async (path: string) => { state.path = path; }),
        refreshMetadata: vi.fn(async () => {}),
    };
    return { host, state };
}
const yaml = { parse: JSON.parse, stringify: JSON.stringify };

describe('レシピの形式変換', () => {
    it('未保存の編集を反映し、識別子を追加してから名前を変更する', async () => {
        const { host, state } = setup();
        host.save.mockImplementation(async () => { state.source = 'Unsaved @rice{2%cup}.'; });
        await convertRecipe(host, 'cook.md', yaml);
        expect(state).toEqual({ path: 'Dinner.cook.md', source: '---\n{"recipe":true}\n---\nUnsaved @rice{2%cup}.' });
        expect(host.rename).toHaveBeenCalledWith('Dinner.cook.md');
    });

    it('保存や変更の前に変換先の重複を検出する', async () => {
        const { host } = setup();
        host.exists.mockReturnValue(true);
        await expect(convertRecipe(host, 'md', yaml)).rejects.toThrow('すでにファイルがあります');
        expect(host.save).not.toHaveBeenCalled();
        expect(host.process).not.toHaveBeenCalled();
        expect(host.rename).not.toHaveBeenCalled();
    });

    it.each(['md', 'cook.md'] as const)('.%s に変換した後に再解析を要求する', async target => {
        const { host, state } = setup();
        host.refreshMetadata.mockImplementation(async () => {
            expect(state.path).toBe(`Dinner.${target}`);
            expect(state.source).toContain('"recipe":true');
        });
        await convertRecipe(host, target, yaml);
        expect(host.refreshMetadata).toHaveBeenCalledOnce();
    });

    it('すでに識別子がある場合も再解析する', async () => {
        const source = '---\n{"recipe":true,"servings":4}\n---\nMix @rice{}.';
        const { host, state } = setup(source);
        await convertRecipe(host, 'cook.md', yaml);
        expect(host.process).not.toHaveBeenCalled();
        expect(host.refreshMetadata).toHaveBeenCalledOnce();
        expect(state.source).toBe(source);
    });

    it('.cook への変換時や改名の失敗時は Markdown の再解析を要求しない', async () => {
        const first = setup();
        first.state.path = 'Dinner.cook.md';
        await convertRecipe(first.host, 'cook', yaml);
        expect(first.host.refreshMetadata).not.toHaveBeenCalled();
        const second = setup();
        second.host.rename.mockRejectedValue(new Error('Rename failed'));
        await expect(convertRecipe(second.host, 'md', yaml)).rejects.toThrow('Rename failed');
        expect(second.host.refreshMetadata).not.toHaveBeenCalled();
    });

    it('原文や拡張子を変更する前に YAML を検証する', async () => {
        const { host, state } = setup('---\n{bad}\n---\nMix.');
        await expect(convertRecipe(host, 'md', yaml)).rejects.toThrow();
        expect(host.process).not.toHaveBeenCalled();
        expect(state.path).toBe('Dinner.cook');
    });

    it('読み取り後の変更を上書きしない', async () => {
        const { host, state } = setup();
        host.process.mockImplementation(async update => {
            state.source = 'Changed in another editor';
            state.source = update(state.source);
        });
        await expect(convertRecipe(host, 'md', yaml)).rejects.toThrow('変換中にレシピの内容が変わりました');
        expect(state.source).toBe('Changed in another editor');
        expect(host.rename).not.toHaveBeenCalled();
    });

    it('改名に失敗した場合も新しい編集を取り消さない', async () => {
        const { host, state } = setup();
        host.rename.mockImplementation(async () => {
            state.source += '\nConcurrent edit';
            throw new Error('Rename failed');
        });
        await expect(convertRecipe(host, 'md', yaml)).rejects.toThrow('Rename failed');
        expect(state.path).toBe('Dinner.cook');
        expect(state.source).toContain('Concurrent edit');
        expect(host.process).toHaveBeenCalledTimes(1);
    });

    it('非同期処理後に変換先の重複と改名を再確認する', async () => {
        const { host } = setup();
        host.exists.mockReturnValueOnce(false).mockReturnValue(true);
        await expect(convertRecipe(host, 'md', yaml)).rejects.toThrow('すでにファイルがあります');
        expect(host.process).not.toHaveBeenCalled();
        const second = setup();
        second.host.save.mockImplementation(async () => { second.state.path = 'Other.cook'; });
        await expect(convertRecipe(second.host, 'md', yaml)).rejects.toThrow('名前が変わりました');
        expect(second.host.rename).not.toHaveBeenCalled();
    });

    it('同じ形式への変換では書き込まない', async () => {
        const { host } = setup();
        await convertRecipe(host, 'cook', yaml);
        expect(host.save).not.toHaveBeenCalled();
    });

    it('改名前にエディタを同期し、新しい変更がある場合は中止する', async () => {
        const { host } = setup();
        host.synchronize.mockRejectedValue(new Error('Editor changed'));
        await expect(convertRecipe(host, 'md', yaml)).rejects.toThrow('Editor changed');
        expect(host.rename).not.toHaveBeenCalled();
    });

    it('変更のないエディタのバッファだけを更新する', async () => {
        const replace = vi.fn();
        await synchronizeRecipeBuffers([{ read: () => 'old', replace }], 'old', 'new');
        expect(replace).toHaveBeenCalledWith('new');
        replace.mockClear();
        await synchronizeRecipeBuffers([{ read: () => 'new', replace }], 'old', 'new');
        expect(replace).not.toHaveBeenCalled();
        await expect(synchronizeRecipeBuffers([{ read: () => 'user edit', replace }], 'old', 'new')).rejects.toThrow('内容が変わりました');
        expect(replace).not.toHaveBeenCalled();
    });
});
