// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import type { CooklangRecipe } from '@cooklang/cooklang';
import { writable } from 'svelte/store';
import { defaultRecipeTemplate } from '../utils/recipeTemplate';
import { embedSettings } from '../utils/embedSettings';
import RecipeEmbed from './RecipeEmbed.svelte';
import RecipePreview from './RecipePreview.svelte';
import ReferenceLink from './components/ReferenceLink.svelte';
import TimerButton from './components/TimerButton.svelte';
import type {
    EmbedRenderState,
    RecipeHostAdapter,
    RecipeRenderModel,
    ResolvedRecipeReference,
    TimerController,
} from './types';
import type { TimerSnapshot } from '../services/TimerService';

vi.mock('@cooklang/cooklang', () => ({
    ingredient_should_be_listed: () => true,
    ingredient_display_name: (ingredient: { name: string }) => ingredient.name,
    cookware_display_name: (cookware: { name: string }) => cookware.name,
    quantity_display: (quantity: { display?: string }) => quantity.display ?? '',
    getFlatCookware: (recipe: { cookware: Array<{ name: string; quantity?: { display?: string } }> }) =>
        recipe.cookware.map(item => ({
            name: item.name,
            displayText: item.quantity?.display ?? null,
        })),
}));

afterEach(cleanup);

function settings() {
    return {
        showImages: true,
        showIngredientList: true,
        showCookwareList: true,
        showTimersList: true,
        showTotalTime: true,
        showTimersInline: true,
        showQuantitiesInline: true,
        timersTick: false,
        timersRing: false,
        highlightIngredientCookware: true,
        groupIngredientsBySection: false,
        defaultView: 'source' as const,
        defaultRecipeFormat: 'cook' as const,
        recipeTemplate: defaultRecipeTemplate(),
        ingredientUnits: 'g,個',
        ingredientUnitsVersion: 2,
        showServingsScaler: true,
        twoColumnLayout: true,
        enableStepTracking: true,
        servingsLabel: '',
        metadataLabel: '',
        ingredientLabel: '',
        cookwareLabel: '',
        timersLabel: '',
        methodLabel: '',
        secondsLabel: '',
        minutesLabel: '',
        hoursLabel: '',
    };
}

function recipe(): CooklangRecipe {
    const timerQuantity = {
        value: {
            type: 'range',
            value: {
                start: { type: 'regular', value: 2 },
                end: { type: 'regular', value: 4 },
            },
        },
        unit: 'min',
        display: '2-4 min',
    };
    return {
        title: 'Weeknight curry',
        description: 'Fast and warming.',
        servings: 4,
        tags: new Set(['quick']),
        ingredients: [{
            name: 'flour',
            note: null,
            reference: null,
            quantity: {
                value: { type: 'number', value: { type: 'regular', value: 2 } },
                unit: 'cups',
                display: '2 cups',
            },
        }],
        cookware: [{ name: 'bowl', note: null, quantity: null }],
        timers: [{ name: 'rest', quantity: timerQuantity }],
        inlineQuantities: [{ display: '50 g' }],
        sections: [{
            name: null,
            content: [{
                type: 'step',
                value: {
                    number: 1,
                    items: [
                        { type: 'text', value: 'Mix ' },
                        { type: 'ingredient', index: 0 },
                        { type: 'text', value: ' in a ' },
                        { type: 'cookware', index: 0 },
                        { type: 'text', value: ' for ' },
                        { type: 'timer', index: 0 },
                        { type: 'text', value: ' with ' },
                        { type: 'inlineQuantity', index: 0 },
                        { type: 'text', value: '.' },
                    ],
                },
            }],
        }],
        rawMetadata: new Map([['title', 'Weeknight curry'], ['oven', '220 C']]),
    } as unknown as CooklangRecipe;
}

function preparationRecipe(notes: Array<string | null> = ['juice', 'zest']): CooklangRecipe {
    const ingredients = notes.map((note, index) => ({
        name: 'lemon',
        note,
        reference: null,
        quantity: {
            value: { type: 'number', value: { type: 'regular', value: index === 0 ? 1 : 0.5 } },
            unit: null,
            display: index === 0 ? '1' : '0.5',
        },
    }));
    return {
        ...recipe(),
        ingredients,
        cookware: [],
        timers: [],
        inlineQuantities: [],
        sections: [{
            name: null,
            content: [{
                type: 'step',
                value: {
                    number: 1,
                    items: [
                        { type: 'text', value: 'Use ' },
                        ...ingredients.flatMap((_, index) => [
                            ...(index > 0 ? [{ type: 'text', value: ' and ' }] : []),
                            { type: 'ingredient', index },
                        ]),
                        { type: 'text', value: '.' },
                    ],
                },
            }],
        }],
    } as unknown as CooklangRecipe;
}

function model(overrides: Partial<RecipeRenderModel> = {}): RecipeRenderModel {
    const callbacks = {
        onScaleChange: vi.fn(),
        onIngredientToggle: vi.fn(),
        onStepActivate: vi.fn(),
    };
    const host: RecipeHostAdapter = {
        getResourcePath: file => file.path,
        resolveReference: () => null,
        openReference: vi.fn(),
        openWikiLink: vi.fn(),
    };
    const timers: TimerController = {
        toggle: vi.fn(),
        reset: vi.fn(),
        subscribe: () => () => {},
    };
    return {
        instanceId: 'test-recipe',
        interactive: true,
        recipe: recipe(),
        file: null,
        settings: settings(),
        state: {
            scale: 1,
            baseServings: 4,
            displayServings: 4,
            checkedIngredients: new Set(),
            currentStep: -1,
        },
        callbacks,
        host,
        timers,
        ...overrides,
    };
}

describe('RecipePreview', () => {
    it('見出しに人数の単位を反映し、合計時間を非表示にできる', () => {
        const preview = model();
        preview.settings.servingsLabel = '食分';
        preview.settings.showTotalTime = false;
        preview.recipe.time = 75;
        preview.recipe.rawMetadata.set('time', 75);
        const { container } = render(RecipePreview, { model: preview });
        expect(container.querySelector('.cook-hero')?.textContent).toContain('4食分');
        expect(container.querySelector('.cook-stepper-val')?.textContent).toContain('4食分');
        expect(container.textContent).not.toContain('1時間15分');
        expect(container.textContent).not.toContain('75');
    });

    it('プレビューと埋め込みで材料の帯分数と時間の範囲を同じように表示する', async () => {
        const preview = model();
        const ingredient = preview.recipe.ingredients[0];
        ingredient.name = 'マヨネーズ';
        ingredient.quantity = {
            value: { type: 'number', value: { type: 'regular', value: 1.5 } },
            unit: '大さじ',
            scalable: true,
        };
        preview.recipe.timers[0] = {
            name: null,
            quantity: {
                value: { type: 'range', value: {
                    start: { type: 'regular', value: 10 },
                    end: { type: 'regular', value: 15 },
                } },
                unit: '分',
                scalable: false,
            },
        };
        const view = render(RecipePreview, { model: preview });
        const renderState = writable<EmbedRenderState>({
            status: 'ready',
            model: { ...preview, settings: embedSettings(preview.settings), interactive: false, timers: null },
        });
        const embed = render(RecipeEmbed, { renderState });
        for (const { container } of [view, embed]) {
            expect(container.querySelector('.cook-ing-qty')?.textContent).toBe('大さじ1と1/2');
            expect(container.querySelector('.cook-step-text')?.textContent).toContain('大さじ1と1/2');
            expect(container.querySelector('.cook-step-text')?.textContent).toContain('10〜15分');
        }
        expect(view.container.querySelector('.cook-timer-list')?.textContent).toContain('10〜15分');
        expect(embed.container.querySelector('button')).toBeNull();
        await fireEvent.click(screen.getByRole('button', { name: 'タイマーを開始（10〜15分）' }));
        const slider = screen.getByRole('slider') as HTMLInputElement;
        expect([slider.min, slider.max, slider.step, slider.value]).toEqual(['600', '900', '60', '780']);
        expect(slider.getAttribute('aria-valuetext')).toBe('13分');
        await fireEvent.keyDown(slider, { key: 'Enter' });
        expect(preview.timers?.toggle).toHaveBeenCalledWith(expect.any(String), 780, '');
    });

    it('曖昧な時間は一覧と手順に残し、開始ボタンは表示しない', () => {
        const preview = model();
        const quantity = {
            value: { type: 'text' as const, value: '約10分' },
            display: '約10分',
            unit: null,
            scalable: false,
        };
        preview.recipe.timers[0] = { name: '休ませる', quantity };
        const { container } = render(RecipePreview, { model: preview });
        expect(screen.getAllByText('約10分（時間を読み取れません）')).toHaveLength(2);
        expect(screen.getAllByText('休ませる')).toHaveLength(2);
        expect(container.querySelector('.cook-timer-btn')).toBeNull();
    });

    it('renders the shared recipe surface and exposes accessible interactions', async () => {
        const renderModel = model();
        render(RecipePreview, { model: renderModel });

        expect(screen.getByRole('heading', { name: 'Weeknight curry' })).toBeTruthy();
        expect(screen.getByRole('navigation', { name: 'レシピ内の移動と人数の変更' })).toBeTruthy();
        expect(screen.getByRole('complementary', { name: '材料と調理器具' })).toBeTruthy();
        for (const name of ['材料', '調理器具', 'タイマー', '作り方']) {
            expect(screen.getByRole('heading', { name })).toBeTruthy();
        }
        expect(screen.getByText('Fast and warming.')).toBeTruthy();
        expect(screen.getAllByText('2〜4分')).toHaveLength(2);
        expect(screen.getByText('220 C')).toBeTruthy();

        const checkbox = screen.getByRole('checkbox', { name: 'flourをチェックする' });
        expect(checkbox.closest('label')?.classList.contains('cook-ing-checkbox-hit')).toBe(true);
        await fireEvent.click(checkbox);
        expect(renderModel.callbacks.onIngredientToggle).toHaveBeenCalledWith('flour');

        await fireEvent.click(screen.getByRole('button', { name: '人数を増やす' }));
        expect(renderModel.callbacks.onScaleChange).toHaveBeenCalledWith(5);

        await fireEvent.click(screen.getByRole('button', { name: '手順1を現在の手順にする' }));
        expect(renderModel.callbacks.onStepActivate).toHaveBeenCalledWith(0);

        await fireEvent.click(screen.getByRole('button', { name: /タイマー「rest」を開始/ }));
        expect(screen.getByRole('dialog', { name: 'タイマー「rest」の時間を選択' })).toBeTruthy();
        expect(renderModel.timers?.toggle).not.toHaveBeenCalled();
    });

    it('keeps step tracking available while an inline timer is running', async () => {
        let timerListener: ((snapshot: TimerSnapshot | null) => void) | undefined;
        const renderModel = model({
            timers: {
                toggle: vi.fn(),
                reset: vi.fn(),
                subscribe: (_key, listener) => {
                    timerListener = listener;
                    return () => {};
                },
            },
        });
        render(RecipePreview, { model: renderModel });

        timerListener?.({
            id: 'timer-id',
            duration: 120,
            remaining: 90,
            label: 'rest',
            status: 'running',
        });
        await screen.findByRole('button', { name: 'タイマー「rest」を一時停止（1分30秒）' });

        const step = document.querySelector<HTMLElement>('.cook-step');
        expect(step).toBeTruthy();
        if (!step) throw new Error('手順が表示されていません。');
        await fireEvent.click(step);

        expect(renderModel.callbacks.onStepActivate).toHaveBeenCalledOnce();
        expect(renderModel.callbacks.onStepActivate).toHaveBeenCalledWith(0);

        await fireEvent.click(screen.getByRole('button', { name: 'タイマー「rest」を一時停止（1分30秒）' }));
        expect(renderModel.timers?.toggle).toHaveBeenCalledOnce();
        expect(renderModel.callbacks.onStepActivate).toHaveBeenCalledOnce();
    });

    it('honors settings that hide optional recipe regions', () => {
        const renderModel = model({
            settings: {
                ...settings(),
                showIngredientList: false,
                showCookwareList: false,
                showTimersList: false,
                showServingsScaler: false,
            },
        });
        render(RecipePreview, { model: renderModel });

        expect(screen.queryByRole('heading', { name: '材料' })).toBeNull();
        expect(screen.queryByRole('heading', { name: '調理器具' })).toBeNull();
        expect(screen.queryByRole('heading', { name: 'タイマー' })).toBeNull();
        expect(screen.queryByRole('button', { name: '人数を増やす' })).toBeNull();
    });

    it('uses the first parsed image URL when no sibling title image exists', () => {
        const recipeWithImages = recipe();
        recipeWithImages.images = [
            'https://example.com/curry.jpg',
            'https://example.com/curry-alt.jpg',
        ];

        render(RecipePreview, { model: model({ recipe: recipeWithImages }) });

        expect(screen.getByRole('img', { name: 'Weeknight curryの完成写真' }).getAttribute('src'))
            .toBe('https://example.com/curry.jpg');
        expect(screen.queryByText('https://example.com/curry.jpg')).toBeNull();
    });

    it('does not render parsed image metadata when images are disabled', () => {
        const recipeWithImage = recipe();
        recipeWithImage.images = 'https://example.com/curry.jpg';

        render(RecipePreview, {
            model: model({
                recipe: recipeWithImage,
                settings: { ...settings(), showImages: false },
            }),
        });

        expect(screen.queryByRole('img', { name: 'Weeknight curryの完成写真' })).toBeNull();
    });

    it('only makes HTTP(S) metadata values actionable', () => {
        const recipeWithLinks = recipe();
        recipeWithLinks.source = { name: 'Unsafe source', url: 'javascript:alert(1)' };
        recipeWithLinks.rawMetadata = new Map([
            ['title', 'Weeknight curry'],
            ['website', 'https://example.com/recipe'],
            ['script', 'javascript:alert(2)'],
        ]);

        render(RecipePreview, { model: model({ recipe: recipeWithLinks }) });

        expect(screen.getByText('Unsafe source').closest('a')).toBeNull();
        expect(screen.getByText('https://example.com/recipe').closest('a')?.getAttribute('href'))
            .toBe('https://example.com/recipe');
        expect(screen.getByText('javascript:alert(2)').closest('a')).toBeNull();
    });

    it('renders the heading for a single explicitly named section', () => {
        const namedSectionRecipe = recipe();
        namedSectionRecipe.sections[0].name = 'Sauce';

        render(RecipePreview, { model: model({ recipe: namedSectionRecipe }) });

        expect(screen.getByRole('heading', { name: 'Sauce', level: 3 })).toBeTruthy();
    });

    it('expands multiple preparations without toggling the ingredient checkbox', async () => {
        const renderModel = model({ recipe: preparationRecipe() });
        const view = render(RecipePreview, { model: renderModel });

        const details = view.container.querySelector<HTMLDetailsElement>('.cook-ing-details');
        const summary = details?.querySelector<HTMLElement>('summary');
        expect(details?.open).toBe(false);
        expect(Array.from(details?.querySelectorAll('.cook-ing-prep') ?? [], item => item.textContent)).toEqual([
            'juice 1',
            'zest 0.5',
        ]);

        await fireEvent.click(summary!);
        expect(details?.open).toBe(true);
        expect(renderModel.callbacks.onIngredientToggle).not.toHaveBeenCalled();

        await fireEvent.click(summary!.querySelector('.cook-ing-name')!);
        expect(details?.open).toBe(false);
        expect(renderModel.callbacks.onIngredientToggle).not.toHaveBeenCalled();

        await fireEvent.click(screen.getByRole('checkbox', { name: 'lemonをチェックする' }));
        expect(renderModel.callbacks.onIngredientToggle).toHaveBeenCalledWith('lemon');
    });

    it('shows one preparation inline and keeps it in the method when quantities are hidden', () => {
        const renderModel = model({
            recipe: preparationRecipe(['juice']),
            settings: { ...settings(), showQuantitiesInline: false },
        });
        const view = render(RecipePreview, { model: renderModel });

        expect(view.container.querySelector('.cook-ing-details')).toBeNull();
        expect(view.container.querySelector('.cook-ing-single-prep')?.textContent.trim()).toBe('— juice');
        expect(view.container.querySelector('.cook-ing-qty')?.textContent).toBe('1');
        expect(view.container.querySelector('.cook-step-text')?.textContent).toContain('lemon, juice');
        expect(view.container.querySelector('.cook-step-text')?.textContent).not.toContain('(1)');
    });

});

describe('ReferenceLink', () => {
    it('delegates recipe navigation through the host adapter', async () => {
        const reference: ResolvedRecipeReference = {
            targetPath: 'Components/Sauce.cook',
            sourcePath: 'Dinner.cook',
            scaleRequest: null,
        };
        const renderModel = model({
            host: {
                getResourcePath: file => file.path,
                resolveReference: () => reference,
                openReference: vi.fn(),
                openWikiLink: vi.fn(),
            },
        });
        render(ReferenceLink, {
            model: renderModel,
            reference: { name: 'Sauce', components: ['Components'], quantity: null, unit: null },
        });

        await fireEvent.click(screen.getByRole('link', { name: 'Sauce' }));
        expect(renderModel.host.openReference).toHaveBeenCalledWith(reference);
    });
});

describe('TimerButton', () => {
    it('starts a fixed-duration timer immediately', async () => {
        const controller: TimerController = {
            toggle: vi.fn(),
            reset: vi.fn(),
            subscribe: () => () => {},
        };
        render(TimerButton, {
            controller,
            timerKey: 'timer',
            duration: { minimumSeconds: 60, maximumSeconds: 60 },
            label: 'rest',
        });

        await fireEvent.click(screen.getByRole('button', { name: 'タイマー「rest」を開始（1分）' }));
        expect(controller.toggle).toHaveBeenCalledOnce();
        expect(controller.toggle).toHaveBeenCalledWith('timer', 60, 'rest');
        expect(screen.getByText('1分')?.closest('[aria-live]')).toBeNull();
    });

    it('owns the slider pointer stream and releases capture before starting', async () => {
        const controller: TimerController = {
            toggle: vi.fn(),
            reset: vi.fn(),
            subscribe: () => () => {},
        };
        render(TimerButton, {
            controller,
            timerKey: 'timer',
            duration: { minimumSeconds: 60, maximumSeconds: 180 },
            label: 'rest',
        });

        const button = screen.getByRole('button', { name: 'タイマー「rest」を開始（1〜3分）' });
        await fireEvent.click(button);

        const dialog = screen.getByRole('dialog', { name: 'タイマー「rest」の時間を選択' });
        const anchor = button.closest('.cook-timer-range-anchor');
        expect(anchor).toBeTruthy();
        expect(dialog.parentElement).toBe(anchor);
        const slider = screen.getByRole('slider', { name: 'タイマー「rest」の時間' });
        expect(document.activeElement).toBe(slider);
        expect(slider.getAttribute('min')).toBe('60');
        expect(slider.getAttribute('max')).toBe('180');
        expect(slider.getAttribute('step')).toBe('60');
        expect((slider as HTMLInputElement).value).toBe('120');
        expect(slider.getAttribute('aria-valuetext')).toBe('2分');
        expect(screen.getAllByText('1:00')).toHaveLength(1);
        expect(screen.getByText('3:00')).toBeTruthy();
        expect(screen.getByText('指を離すかエンターキーで開始')).toBeTruthy();
        expect(dialog.querySelector('[aria-live]')).toBeNull();
        expect(controller.toggle).not.toHaveBeenCalled();

        await fireEvent.input(slider, { target: { value: '120' } });
        expect(slider.getAttribute('aria-valuetext')).toBe('2分');
        const setPointerCapture = vi.fn();
        const hasPointerCapture = vi.fn(() => true);
        const releasePointerCapture = vi.fn();
        Object.assign(slider, { setPointerCapture, hasPointerCapture, releasePointerCapture });
        const parentPointerDown = vi.fn();
        const parentPointerMove = vi.fn();
        const parentPointerUp = vi.fn();
        const parentPointerCancel = vi.fn();
        const parentTouchStart = vi.fn();
        const parentTouchMove = vi.fn();
        const parentTouchEnd = vi.fn();
        dialog.addEventListener('pointerdown', parentPointerDown);
        dialog.addEventListener('pointermove', parentPointerMove);
        dialog.addEventListener('pointerup', parentPointerUp);
        dialog.addEventListener('pointercancel', parentPointerCancel);
        dialog.addEventListener('touchstart', parentTouchStart);
        dialog.addEventListener('touchmove', parentTouchMove);
        dialog.addEventListener('touchend', parentTouchEnd);

        await fireEvent.touchStart(slider);
        await fireEvent.touchMove(slider);
        await fireEvent.touchEnd(slider);
        expect(parentTouchStart).not.toHaveBeenCalled();
        expect(parentTouchMove).not.toHaveBeenCalled();
        expect(parentTouchEnd).not.toHaveBeenCalled();

        await fireEvent.pointerDown(slider, { pointerId: 6 });
        await fireEvent.pointerCancel(slider, { pointerId: 6 });
        expect(releasePointerCapture).toHaveBeenCalledWith(6);
        expect(controller.toggle).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeTruthy();
        setPointerCapture.mockClear();
        hasPointerCapture.mockClear();
        releasePointerCapture.mockClear();

        await fireEvent.pointerDown(slider, { pointerId: 7 });
        await fireEvent.pointerMove(slider, { pointerId: 7 });
        await fireEvent.pointerUp(slider, { pointerId: 7 });

        expect(setPointerCapture).toHaveBeenCalledWith(7);
        expect(hasPointerCapture).toHaveBeenCalledWith(7);
        expect(releasePointerCapture).toHaveBeenCalledWith(7);
        expect(parentPointerDown).not.toHaveBeenCalled();
        expect(parentPointerMove).not.toHaveBeenCalled();
        expect(parentPointerUp).not.toHaveBeenCalled();
        expect(parentPointerCancel).not.toHaveBeenCalled();
        expect(controller.toggle).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeTruthy();

        await new Promise(resolve => window.setTimeout(resolve, 0));

        expect(controller.toggle).toHaveBeenCalledOnce();
        expect(controller.toggle).toHaveBeenCalledWith('timer', 120, 'rest');
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('uses second precision for a range with sub-minute bounds', async () => {
        render(TimerButton, {
            controller: { toggle: vi.fn(), reset: vi.fn(), subscribe: () => () => {} },
            timerKey: 'timer',
            duration: { minimumSeconds: 30, maximumSeconds: 90 },
            label: '',
        });

        await fireEvent.click(screen.getByRole('button', { name: 'タイマーを開始（30秒〜1分30秒）' }));
        expect(screen.getByRole('slider').getAttribute('step')).toBe('1');
    });

    it('pauses and resumes an existing range timer without opening the selector', async () => {
        const listeners: Array<(snapshot: TimerSnapshot | null) => void> = [];
        const controller: TimerController = {
            toggle: vi.fn(),
            reset: vi.fn(),
            subscribe: (_key, callback) => {
                listeners.push(callback);
                return () => {};
            },
        };
        render(TimerButton, {
            controller,
            timerKey: 'timer',
            duration: { minimumSeconds: 60, maximumSeconds: 180 },
            label: 'rest',
        });

        const listener = listeners[0];
        if (!listener) throw new Error('タイマーが更新通知を受け取る状態になっていません。');
        listener({ id: 'id', duration: 120, remaining: 90, label: 'rest', status: 'running' });
        const runningButton = await screen.findByRole('button', { name: 'タイマー「rest」を一時停止（1分30秒）' });
        expect(runningButton.parentElement?.classList.contains('cook-timer-running')).toBe(true);
        await fireEvent.click(runningButton);
        expect(screen.queryByRole('dialog')).toBeNull();

        listener({ id: 'id', duration: 120, remaining: 90, label: 'rest', status: 'paused' });
        const pausedButton = await screen.findByRole('button', { name: 'タイマー「rest」を再開（1分30秒）' });
        expect(pausedButton.parentElement?.classList.contains('cook-timer-running')).toBe(false);
        await fireEvent.click(pausedButton);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(controller.toggle).toHaveBeenCalledTimes(2);
    });

    it('resets an active timer and allows a new range duration to be selected', async () => {
        const listeners: Array<(snapshot: TimerSnapshot | null) => void> = [];
        const reset = vi.fn(() => {
            for (const listener of listeners) listener(null);
        });
        const controller: TimerController = {
            toggle: vi.fn(),
            reset,
            subscribe: (_key, callback) => {
                listeners.push(callback);
                return () => {};
            },
        };
        render(TimerButton, {
            controller,
            timerKey: 'timer',
            duration: { minimumSeconds: 60, maximumSeconds: 180 },
            label: 'rest',
        });

        listeners[0]?.({ id: 'id', duration: 120, remaining: 90, label: 'rest', status: 'running' });
        const activeTimer = await screen.findByRole('button', { name: 'タイマー「rest」を一時停止（1分30秒）' });
        const resetButton = screen.getByRole('button', { name: 'タイマー「rest」をリセット' });
        expect(resetButton.parentElement).toBe(activeTimer.parentElement);
        expect(activeTimer.parentElement?.classList.contains('cook-timer-chip')).toBe(true);
        expect(activeTimer.querySelector('.cook-timer-icon')).toBeNull();
        await fireEvent.click(resetButton);

        expect(reset).toHaveBeenCalledWith('timer');
        const timerButton = await screen.findByRole('button', { name: 'タイマー「rest」を開始（1〜3分）' });
        expect(screen.queryByRole('button', { name: 'タイマー「rest」をリセット' })).toBeNull();

        await fireEvent.click(timerButton);
        const slider = screen.getByRole('slider');
        await fireEvent.input(slider, { target: { value: '180' } });
        await fireEvent.pointerUp(slider);
        await new Promise(resolve => window.setTimeout(resolve, 0));
        expect(controller.toggle).toHaveBeenCalledWith('timer', 180, 'rest');
    });

    it('reopens a completed range at its midpoint', async () => {
        const listeners: Array<(snapshot: TimerSnapshot | null) => void> = [];
        const controller: TimerController = {
            toggle: vi.fn(),
            reset: vi.fn(),
            subscribe: (_key, callback) => {
                listeners.push(callback);
                return () => {};
            },
        };
        render(TimerButton, {
            controller,
            timerKey: 'timer',
            duration: { minimumSeconds: 60, maximumSeconds: 180 },
            label: 'rest',
        });

        listeners[0]?.({ id: 'id', duration: 120, remaining: 0, label: 'rest', status: 'completed' });
        await fireEvent.click(await screen.findByRole('button', { name: 'タイマー「rest」を開始（0秒）' }));
        expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('120');
        expect(controller.toggle).not.toHaveBeenCalled();
    });

    it('dismisses without starting and supports keyboard activation', async () => {
        const controller: TimerController = {
            toggle: vi.fn(),
            reset: vi.fn(),
            subscribe: () => () => {},
        };
        render(TimerButton, {
            controller,
            timerKey: 'timer',
            duration: { minimumSeconds: 60, maximumSeconds: 180 },
            label: 'rest',
        });
        const button = screen.getByRole('button', { name: 'タイマー「rest」を開始（1〜3分）' });

        await fireEvent.click(button);
        await fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.activeElement).toBe(button);
        expect(controller.toggle).not.toHaveBeenCalled();

        await fireEvent.click(button);
        await fireEvent.pointerDown(document.body);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(controller.toggle).not.toHaveBeenCalled();

        await fireEvent.click(button);
        await fireEvent.click(screen.getByRole('button', { name: '時間の選択を閉じる' }));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(controller.toggle).not.toHaveBeenCalled();

        await fireEvent.click(button);
        const slider = screen.getByRole('slider');
        await fireEvent.input(slider, { target: { value: '180' } });
        await fireEvent.keyDown(slider, { key: 'Enter' });
        expect(controller.toggle).toHaveBeenCalledOnce();
        expect(controller.toggle).toHaveBeenCalledWith('timer', 180, 'rest');
    });

    it('reflects subscribed pause state and unsubscribes on unmount', async () => {
        const listeners: Array<(snapshot: TimerSnapshot | null) => void> = [];
        const unsubscribe = vi.fn();
        const controller: TimerController = {
            toggle: vi.fn(),
            reset: vi.fn(),
            subscribe: (_key, callback) => {
                listeners.push(callback);
                return unsubscribe;
            },
        };
        const view = render(TimerButton, {
            controller,
            timerKey: 'timer',
            duration: { minimumSeconds: 60, maximumSeconds: 60 },
            label: 'rest',
        });

        const listener = listeners[0];
        if (!listener) throw new Error('タイマーが更新通知を受け取る状態になっていません。');
        listener({
            id: 'id',
            duration: 60,
            remaining: 42,
            label: 'rest',
            status: 'paused',
        });
        expect(await screen.findByRole('button', { name: 'タイマー「rest」を再開（42秒）' })).toBeTruthy();

        view.unmount();
        expect(unsubscribe).toHaveBeenCalledOnce();
    });
});
