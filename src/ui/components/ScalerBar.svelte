<script lang="ts">
    import { clampServings } from '../../utils/scaling';
    import type { RecipeRenderModel } from '../types';

    let { model }: { model: RecipeRenderModel } = $props();
    let showScaler = $derived(
        model.settings.showServingsScaler
        && model.state.baseServings !== null
        && model.state.displayServings !== null,
    );

    function scrollTo(event: MouseEvent, selector: string): void {
        event.preventDefault();
        const current = event.currentTarget as HTMLElement;
        current.closest('.cook-rich')
            ?.querySelector(selector)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
</script>

<nav class="cook-bar" aria-label="レシピ内の移動と人数の変更">
    <div class="cook-bar-nav">
        <a class="cook-bar-link" href="#cook-ingredients" onclick={(event) => scrollTo(event, '#cook-ingredients')}>
            {model.settings.ingredientLabel || '材料'}
        </a>
        <a class="cook-bar-link" href="#cook-steps" onclick={(event) => scrollTo(event, '#cook-steps')}>
            {model.settings.methodLabel || '作り方'}
        </a>
    </div>

    {#if showScaler && model.state.displayServings !== null}
        <div class="cook-stepper">
            <button
                type="button"
                class="cook-stepper-btn"
                aria-label="人数を減らす"
                disabled={model.state.displayServings <= 1}
                onclick={() => model.callbacks.onScaleChange(clampServings(model.state.displayServings! - 1))}
            >−</button>
            <span class="cook-stepper-val" aria-live="polite">
                <b>{model.state.displayServings}</b>{model.settings.servingsLabel || '人分'}
            </span>
            <button
                type="button"
                class="cook-stepper-btn"
                aria-label="人数を増やす"
                disabled={model.state.displayServings >= 1000}
                onclick={() => model.callbacks.onScaleChange(clampServings(model.state.displayServings! + 1))}
            >+</button>
        </div>
    {/if}
</nav>
