import { Howl } from 'howler';
import type { CooklangSettings } from '../settings';
import type { AlarmCoordinator } from './AlarmCoordinator';

/** タイマーの内部状態。 */
export interface Timer {
    id: string;
    duration: number;
    remaining: number;
    label: string;
    isRunning: boolean;
    endsAt?: number;
    intervalId?: number;
}

export type TimerStatus = 'running' | 'paused' | 'completed';

export interface TimerSnapshot {
    id: string;
    duration: number;
    remaining: number;
    label: string;
    status: TimerStatus;
}

/** タイマーの開始音の設定。 */
export interface TimerServiceConfig {
    tickSoundUrl: string;
    tickVolume?: number;
}

/** レシピごとのカウントダウンと音声通知を管理する。 */
export class TimerService {
    private timers: Map<string, Timer> = new Map();
    private timerIdsByKey: Map<string, string> = new Map();
    private keysByTimerId: Map<string, string> = new Map();
    private listeners: Map<string, Set<(snapshot: TimerSnapshot | null) => void>> = new Map();
    private tickSound: Howl;
    private readonly handleVisibilityChange = (): void => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        for (const timer of this.timers.values()) this.updateRunningTimer(timer);
    };

    /**
     * @param settings プラグインの設定
     * @param config 開始音の URL と音量
     * @param alarms 各レシピのビューで共有する完了通知
     */
    constructor(
        private settings: Pick<CooklangSettings, 'timersTick'>,
        config: TimerServiceConfig,
        private readonly alarms: Pick<AlarmCoordinator, 'notify' | 'dismiss'>,
    ) {
        this.tickSound = new Howl({
            src: [config.tickSoundUrl],
            volume: config.tickVolume ?? 0.3
        });

        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', this.handleVisibilityChange);
        }
    }

    public toggle(key: string, seconds: number, label: string): void {
        const timerId = this.timerIdsByKey.get(key);
        const timer = timerId ? this.timers.get(timerId) : undefined;
        if (timer?.isRunning) {
            this.pauseTimer(timer.id);
            return;
        }
        if (timer && timer.remaining > 0) {
            this.resumeTimer(timer.id);
            return;
        }
        this.startTimer(seconds, label, undefined, key);
    }

    public subscribe(key: string, listener: (snapshot: TimerSnapshot | null) => void): () => void {
        let listeners = this.listeners.get(key);
        if (!listeners) {
            listeners = new Set();
            this.listeners.set(key, listeners);
        }
        listeners.add(listener);

        const timerId = this.timerIdsByKey.get(key);
        const timer = timerId ? this.timers.get(timerId) : undefined;
        if (timer) listener(this.snapshot(timer));

        return () => {
            const current = this.listeners.get(key);
            current?.delete(listener);
            if (current?.size === 0) this.listeners.delete(key);
        };
    }

    /** 画面上の操作ボタンに対応するタイマーを停止して削除する。 */
    public reset(key: string): void {
        const timerId = this.timerIdsByKey.get(key);
        const timer = timerId ? this.timers.get(timerId) : undefined;
        if (!timerId) return;

        this.alarms.dismiss(timerId);
        if (timer?.intervalId !== undefined) clearInterval(timer.intervalId);
        this.timers.delete(timerId);
        this.timerIdsByKey.delete(key);
        this.keysByTimerId.delete(timerId);
        for (const listener of this.listeners.get(key) ?? []) listener(null);
    }

    /**
     * カウントダウンを開始する。
     * @param seconds 設定時間（秒）
     * @param name タイマー名
     * @param onTick 毎秒、残り時間を受け取るコールバック
     * @param key 画面上の操作ボタンとタイマーを対応付けるキー
     * @returns 管理用のタイマー ID
     */
    public startTimer(
        seconds: number,
        name: string,
        onTick: (remaining: number) => void = () => {},
        key?: string,
    ): string {
        if (key) {
            const previousId = this.timerIdsByKey.get(key);
            if (previousId) this.stopTimer(previousId);
        }
        const timer: Timer = {
            id: this.generateTimerId(),
            duration: seconds,
            remaining: seconds,
            label: name,
            isRunning: true,
            endsAt: Date.now() + seconds * 1000,
        };

        // 開始音を鳴らす。
        this.playTick();

        const intervalId = window.setInterval(() => this.updateRunningTimer(timer, onTick), 1000);

        timer.intervalId = intervalId;
        this.timers.set(timer.id, timer);
        if (key) {
            const previousId = this.timerIdsByKey.get(key);
            if (previousId) this.keysByTimerId.delete(previousId);
            this.timerIdsByKey.set(key, timer.id);
            this.keysByTimerId.set(timer.id, key);
        }
        this.notifyTimer(timer.id);
        return timer.id;
    }

    /** 指定したタイマーを停止し、完了通知も閉じる。 */
    public stopTimer(timerId: string): void {
        this.alarms.dismiss(timerId);
        const timer = this.timers.get(timerId);
        if (!timer) return;
        this.clearTimerInterval(timer);
        timer.isRunning = false;
        timer.endsAt = undefined;
        this.notifyTimer(timerId);
    }

    /** 動作中のタイマーを一時停止する。 */
    public pauseTimer(timerId: string): void {
        const timer = this.timers.get(timerId);
        if (!timer?.isRunning) return;

        // モバイルの WebView はバックグラウンドで定期処理が止まる場合がある。
        // 一時停止する前に、現在時刻から残り時間を再計算する。
        this.updateRunningTimer(timer);
        if (!timer.isRunning) return;

        this.clearTimerInterval(timer);
        timer.isRunning = false;
        timer.endsAt = undefined;
        this.notifyTimer(timerId);
    }

    /** 一時停止中のタイマーを再開し、毎秒 onTick に残り時間を渡す。 */
    public resumeTimer(timerId: string, onTick: (remaining: number) => void = () => {}): void {
        const timer = this.timers.get(timerId);
        if (!timer || timer.isRunning || timer.remaining <= 0) return;

        timer.endsAt = Date.now() + timer.remaining * 1000;
        const intervalId = window.setInterval(() => this.updateRunningTimer(timer, onTick), 1000);

        timer.intervalId = intervalId;
        timer.isRunning = true;
        this.notifyTimer(timerId);
    }

    /** タイマーの残り時間を開始時の設定に戻す。 */
    public resetTimer(timerId: string): void {
        const timer = this.timers.get(timerId);
        if (timer) {
            this.stopTimer(timerId);
            timer.remaining = timer.duration;
            timer.isRunning = false;
            timer.endsAt = undefined;
            this.notifyTimer(timerId);
        }
    }

    /** 指定したタイマーの状態を返す。該当するタイマーがなければ undefined。 */
    public getTimer(timerId: string): Timer | undefined {
        return this.timers.get(timerId);
    }

    /** 管理中のタイマーをすべて返す。 */
    public getAllTimers(): Timer[] {
        return Array.from(this.timers.values());
    }

    public getSnapshot(key: string): TimerSnapshot | null {
        const timerId = this.timerIdsByKey.get(key);
        const timer = timerId ? this.timers.get(timerId) : undefined;
        return timer ? this.snapshot(timer) : null;
    }

    /** 設定に従って開始音を鳴らす。 */
    public playTick(): void {
        if (this.settings.timersTick) this.tickSound.play();
    }

    /** すべてのタイマーを停止し、リソースを解放する。 */
    public dispose(): void {
        if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', this.handleVisibilityChange);
        }

        for (const timer of this.timers.values()) {
            this.alarms.dismiss(timer.id);
            if (timer.intervalId !== undefined) {
                clearInterval(timer.intervalId);
            }
        }
        this.timers.clear();
        this.timerIdsByKey.clear();
        this.keysByTimerId.clear();
        this.listeners.clear();

        // 共通のアラーム音はプラグインが管理するため、ここでは開始音だけを解放する。
        this.tickSound.unload();
    }

    /** タイマーごとに一意の ID を発行する。 */
    private generateTimerId(): string {
        return `timer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    private updateRunningTimer(timer: Timer, onTick: (remaining: number) => void = () => {}): void {
        if (!timer.isRunning || timer.endsAt === undefined) return;

        timer.remaining = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
        if (timer.remaining <= 0) {
            this.clearTimerInterval(timer);
            timer.isRunning = false;
            timer.endsAt = undefined;
            // 完了時のコールバックがタイマーを直ちにリセット・破棄できるよう、
            // 先にアラームを登録する。
            this.alarms.notify(timer.id, timer.label);
        }

        onTick(timer.remaining);
        this.notifyTimer(timer.id);
    }

    private clearTimerInterval(timer: Timer): void {
        if (timer.intervalId !== undefined) clearInterval(timer.intervalId);
        timer.intervalId = undefined;
    }

    private notifyTimer(timerId: string): void {
        const key = this.keysByTimerId.get(timerId);
        const timer = this.timers.get(timerId);
        if (!key || !timer) return;
        const snapshot = this.snapshot(timer);
        for (const listener of this.listeners.get(key) ?? []) listener(snapshot);
    }

    private snapshot(timer: Timer): TimerSnapshot {
        return {
            id: timer.id,
            duration: timer.duration,
            remaining: timer.remaining,
            label: timer.label,
            status: timer.isRunning
                ? 'running'
                : timer.remaining <= 0
                    ? 'completed'
                    : 'paused',
        };
    }
}
