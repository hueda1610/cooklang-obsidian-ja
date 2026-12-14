<script lang="ts">
    import { onMount, tick } from 'svelte';
    import type { TimerSnapshot } from '../../services/TimerService';
    import {
        formatDurationSeconds,
        formatTime,
        formatTimerDuration,
        timerRangeMidpoint,
        timerRangeStep,
        type TimerDuration,
    } from '../../utils/timeFormatters';
    import type { TimerController } from '../types';

    let {
        controller,
        timerKey,
        duration,
        label,
    }: {
        controller: TimerController;
        timerKey: string;
        duration: TimerDuration;
        label: string;
    } = $props();

    let snapshot = $state<TimerSnapshot | null>(null);
    let buttonElement = $state<HTMLButtonElement>();
    let popoverElement = $state<HTMLSpanElement>();
    let sliderElement = $state<HTMLInputElement>();
    let selectorOpen = $state(false);
    let selectorReady = $state(false);
    let selectedSeconds = $state(0);
    let popoverLeft = $state(0);
    let pendingPointerStart: number | undefined;
    let status = $derived(snapshot?.status ?? 'idle');
    let isRange = $derived(duration.minimumSeconds !== duration.maximumSeconds);
    let sliderStep = $derived(timerRangeStep(duration));
    let sliderHelpId = $derived(`cook-timer-range-help-${timerKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`);
    let displayTime = $derived(snapshot ? formatTime(snapshot.remaining) : formatTimerDuration(duration));
    let action = $derived(status === 'running' ? '一時停止' : status === 'paused' ? '再開' : '開始');
    let timerName = $derived(label ? `タイマー「${label}」` : 'タイマー');
    let spokenTime = $derived(snapshot ? formatDurationSeconds(snapshot.remaining) : displayTime);
    let accessibleLabel = $derived(`${timerName}を${action}（${spokenTime}）`);

    onMount(() => {
        const unsubscribe = controller.subscribe(timerKey, value => {
            snapshot = value;
        });

        function handleOutsidePointer(event: PointerEvent): void {
            if (!selectorOpen || !(event.target instanceof Node)) return;
            if (buttonElement?.contains(event.target) || popoverElement?.contains(event.target)) return;
            closeSelector(false);
        }

        function handleKeydown(event: KeyboardEvent): void {
            if (selectorOpen && event.key === 'Escape') {
                event.preventDefault();
                closeSelector(true);
            }
        }

        function handleViewportChange(): void {
            if (selectorOpen) positionPopover();
        }

        document.addEventListener('pointerdown', handleOutsidePointer, true);
        document.addEventListener('keydown', handleKeydown);
        window.addEventListener('resize', handleViewportChange);
        window.addEventListener('scroll', handleViewportChange, true);

        return () => {
            if (pendingPointerStart !== undefined) window.clearTimeout(pendingPointerStart);
            unsubscribe();
            document.removeEventListener('pointerdown', handleOutsidePointer, true);
            document.removeEventListener('keydown', handleKeydown);
            window.removeEventListener('resize', handleViewportChange);
            window.removeEventListener('scroll', handleViewportChange, true);
        };
    });

    function activate(event: MouseEvent): void {
        event.stopPropagation();

        if (status === 'running' || status === 'paused' || !isRange) {
            controller.toggle(timerKey, duration.minimumSeconds, label);
            return;
        }

        openSelector();
    }

    function openSelector(): void {
        selectedSeconds = timerRangeMidpoint(duration);
        selectorReady = false;
        selectorOpen = true;
        void tick().then(() => {
            if (!selectorOpen) return;
            positionPopover();
            selectorReady = true;
            focusWithoutScrolling(sliderElement);
        });
    }

    function closeSelector(restoreFocus: boolean): void {
        if (!selectorOpen) return;
        if (pendingPointerStart !== undefined) {
            window.clearTimeout(pendingPointerStart);
            pendingPointerStart = undefined;
        }
        selectorOpen = false;
        selectorReady = false;
        if (restoreFocus) void tick().then(() => focusWithoutScrolling(buttonElement));
    }

    function focusWithoutScrolling(element?: HTMLElement): void {
        if (!element) return;
        try {
            element.focus({ preventScroll: true });
        } catch {
            element.focus();
        }
    }

    function positionPopover(): void {
        if (!buttonElement || !popoverElement) return;

        // 本文の列に左右の余白がある。時間の選択欄もこの内側に収める。
        const columns = buttonElement.closest('.cook-cols');
        const margin = columns ? 0 : 8;
        const anchor = popoverElement.parentElement ?? buttonElement;
        const anchorRect = anchor.getBoundingClientRect();
        const popoverRect = popoverElement.getBoundingClientRect();
        const pane = columns ?? buttonElement.closest('.cook-preview-view, .view-content, .workspace-leaf-content');
        const paneRect = pane?.getBoundingClientRect();
        const boundaryLeft = paneRect?.left ?? 0;
        const boundaryRight = paneRect?.right ?? window.innerWidth;
        const targetLeft = Math.min(
            Math.max(anchorRect.left, boundaryLeft + margin),
            Math.max(boundaryLeft + margin, boundaryRight - popoverRect.width - margin),
        );
        popoverLeft = targetLeft - anchorRect.left;
    }

    function updateSelection(event: Event): void {
        selectedSeconds = Number((event.currentTarget as HTMLInputElement).value);
    }

    function startSelected(): void {
        if (!selectorOpen) return;
        const seconds = selectedSeconds;
        closeSelector(true);
        controller.toggle(timerKey, seconds, label);
    }

    function handleSliderKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        startSelected();
    }

    function ownPointerStream(slider: HTMLInputElement): { destroy: () => void } {
        slider.addEventListener('pointerdown', handleSliderPointerDown);
        slider.addEventListener('pointermove', handleSliderPointerMove);
        slider.addEventListener('pointerup', handleSliderPointerUp);
        slider.addEventListener('pointercancel', handleSliderPointerCancel);
        slider.addEventListener('touchstart', stopSliderTouchPropagation);
        slider.addEventListener('touchmove', stopSliderTouchPropagation);
        slider.addEventListener('touchend', stopSliderTouchPropagation);
        slider.addEventListener('touchcancel', stopSliderTouchPropagation);

        return {
            destroy: () => {
                slider.removeEventListener('pointerdown', handleSliderPointerDown);
                slider.removeEventListener('pointermove', handleSliderPointerMove);
                slider.removeEventListener('pointerup', handleSliderPointerUp);
                slider.removeEventListener('pointercancel', handleSliderPointerCancel);
                slider.removeEventListener('touchstart', stopSliderTouchPropagation);
                slider.removeEventListener('touchmove', stopSliderTouchPropagation);
                slider.removeEventListener('touchend', stopSliderTouchPropagation);
                slider.removeEventListener('touchcancel', stopSliderTouchPropagation);
            },
        };
    }

    function handleSliderPointerDown(event: PointerEvent): void {
        event.stopPropagation();
        const slider = event.currentTarget as HTMLInputElement;
        try {
            slider.setPointerCapture(event.pointerId);
        } catch {
            // WebView のイベントが遅れ、すでにポインター操作が終了している場合がある。
        }
    }

    function handleSliderPointerMove(event: PointerEvent): void {
        event.stopPropagation();
    }

    function handleSliderPointerUp(event: PointerEvent): void {
        event.stopPropagation();
        const slider = event.currentTarget as HTMLInputElement;
        releaseSliderPointer(slider, event.pointerId);

        // Android WebView では pointerup 中にスライダーを削除すると、
        // 暗黙のポインターキャプチャが残ってスクロールできなくなることがある。
        // 解放処理が終わった後に時間選択を閉じる。
        pendingPointerStart = window.setTimeout(() => {
            pendingPointerStart = undefined;
            startSelected();
        }, 0);
    }

    function handleSliderPointerCancel(event: PointerEvent): void {
        event.stopPropagation();
        releaseSliderPointer(event.currentTarget as HTMLInputElement, event.pointerId);
    }

    function stopSliderTouchPropagation(event: TouchEvent): void {
        // モバイル版 Obsidian の画面移動に使われるタッチイベントの伝播だけを止める。
        // スライダーの操作はポインターイベントに任せる。
        event.stopPropagation();
    }

    function releaseSliderPointer(slider: HTMLInputElement, pointerId: number): void {
        if (slider.hasPointerCapture?.(pointerId)) slider.releasePointerCapture(pointerId);
    }

    function closeFromButton(event: MouseEvent): void {
        event.stopPropagation();
        closeSelector(true);
    }

    function resetTimer(event: MouseEvent): void {
        event.stopPropagation();
        closeSelector(false);
        controller.reset(timerKey);
        void tick().then(() => focusWithoutScrolling(buttonElement));
    }

</script>

<span class="cook-timer-range-anchor">
    <span class="cook-timer-chip" class:cook-timer-running={status === 'running'}>
        {#if status === 'running' || status === 'paused'}
            <button
                type="button"
                class="cook-timer-reset-btn"
                aria-label={`${timerName}をリセット`}
                onclick={resetTimer}
            >↺</button>
        {/if}

        <button
            bind:this={buttonElement}
            type="button"
            class="cook-timer-btn"
            aria-label={accessibleLabel}
            aria-pressed={status === 'running'}
            aria-haspopup={isRange ? 'dialog' : undefined}
            aria-expanded={isRange ? selectorOpen : undefined}
            onclick={activate}
        >
            {#if status !== 'running' && status !== 'paused'}
                <span class="cook-timer-icon" aria-hidden="true">⏱</span>
            {/if}
            <span class="cook-amt amount">{displayTime}</span>
            {#if label}<span class="cook-timer-name">{label}</span>{/if}
        </button>
    </span>

    {#if selectorOpen}
        <span
            bind:this={popoverElement}
            class="cook-timer-range-popover"
            class:cook-timer-range-ready={selectorReady}
            role="dialog"
            tabindex="-1"
            aria-label={`${timerName}の時間を選択`}
            style={`left: ${popoverLeft}px;`}
        >
            <span class="cook-timer-range-header">
                <span class="cook-timer-range-value">{formatTime(selectedSeconds)}</span>
                <button
                    type="button"
                    class="cook-timer-range-close"
                    aria-label="時間の選択を閉じる"
                    onclick={closeFromButton}
                >×</button>
            </span>
            <input
                bind:this={sliderElement}
                use:ownPointerStream
                class="cook-timer-range-slider"
                type="range"
                min={duration.minimumSeconds}
                max={duration.maximumSeconds}
                step={sliderStep}
                value={selectedSeconds}
                aria-label={`${timerName}の時間`}
                aria-valuetext={formatDurationSeconds(selectedSeconds)}
                aria-describedby={sliderHelpId}
                oninput={updateSelection}
                onkeydown={handleSliderKeydown}
            />
            <span class="cook-timer-range-bounds" aria-hidden="true">
                <span>{formatTime(duration.minimumSeconds)}</span>
                <span>{formatTime(duration.maximumSeconds)}</span>
            </span>
            <span id={sliderHelpId} class="cook-timer-range-help">
                指を離すかエンターキーで開始
            </span>
        </span>
    {/if}
</span>
