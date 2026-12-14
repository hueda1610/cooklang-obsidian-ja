<script lang="ts">
    import type { Timer } from '@cooklang/cooklang';
    import { quantity_display } from '../../recipeHelpers';
    import { formatTimerDuration, type TimerDuration } from '../../utils/timeFormatters';

    let { timer, duration }: { timer: Timer; duration: TimerDuration | null } = $props();
</script>

{#if duration}
    <span class="cook-amt amount">{formatTimerDuration(duration)}</span>
{:else if timer.quantity}
    <span class="cook-amt amount">{quantity_display(timer.quantity)}（時間を読み取れません）</span>
{/if}
{#if timer.name}<span class="cook-timer-name">{timer.name}</span>{/if}
