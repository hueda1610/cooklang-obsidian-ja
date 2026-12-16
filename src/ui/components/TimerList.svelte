<script lang="ts">
    import { timerDurationFromQuantity, timerUnitMap } from '../../utils/timeFormatters';
    import type { RecipeRenderModel } from '../types';
    import TimerText from './TimerText.svelte';

    let { model }: { model: RecipeRenderModel } = $props();
    let unitMap = $derived(timerUnitMap(model.settings));
</script>

{#if model.settings.showTimersList && model.recipe.timers.length}
    <section class="cook-timer-list">
        <h2 class="cook-section-title">{model.settings.timersLabel || 'タイマー'}</h2>
        <ul class="timers">
            {#each model.recipe.timers as timer}
                <li>
                    <TimerText {timer} duration={timerDurationFromQuantity(timer.quantity, unitMap)} />
                </li>
            {/each}
        </ul>
    </section>
{/if}
