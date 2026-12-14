export interface RecipeLeaf {
    readonly view?: object;
    getViewState(): { type: string; state?: Record<string, unknown> };
}

/** セッション中の表示先だけを決める。ビューの状態やファイル内容は保存しない。 */
export class RecipeViewRouter<L extends RecipeLeaf> {
    private native = new WeakMap<L, string>();
    private automatic = new WeakMap<L, string>();
    private seen = new WeakMap<L, string>();
    private pending = new WeakMap<L, string>();
    private reroute = new WeakSet<L>();
    private suspended = new Set<string>();
    private scheduled = new Map<L, ReturnType<typeof setTimeout>>();
    private disposed = false;

    constructor(
        private recognized: (path: string, leaf: L) => boolean | undefined,
        private switchView: (leaf: L, type: 'cook' | 'markdown', path: string, isCurrent: () => boolean) => Promise<void>,
        private onError: (error: unknown) => void,
        private defaultView: () => 'source' | 'preview' = () => 'source',
    ) {}

    editAsMarkdown(leaf: L, path: string): void {
        this.native.set(leaf, path);
        this.seen.set(leaf, path);
        this.automatic.delete(leaf);
    }

    openAsRecipe(leaf: L): void {
        this.native.delete(leaf);
        this.automatic.delete(leaf);
    }

    suspend(path: string): void { this.suspended.add(path); }
    resume(path: string): void { this.suspended.delete(path); }
    dispose(): void {
        this.disposed = true;
        this.suspended.clear();
        for (const timer of this.scheduled.values()) clearTimeout(timer);
        this.scheduled.clear();
    }

    private schedule(leaf: L): void {
        if (this.disposed || this.scheduled.has(leaf)) return;
        // 再試行の前に、ブラウザーが移動や描画を処理できるようにする。
        this.scheduled.set(leaf, setTimeout(() => {
            this.scheduled.delete(leaf);
            void this.route(leaf);
        }, 0));
    }

    rename(leaf: L, oldPath: string, newPath: string): void {
        if (this.native.get(leaf) === oldPath) this.native.set(leaf, newPath);
        if (this.automatic.get(leaf) === oldPath) this.automatic.set(leaf, newPath);
        if (this.seen.get(leaf) === oldPath) this.seen.set(leaf, newPath);
    }

    async route(leaf: L): Promise<void> {
        if (this.disposed) return;
        const scheduled = this.scheduled.get(leaf);
        if (scheduled !== undefined) {
            clearTimeout(scheduled);
            this.scheduled.delete(leaf);
        }
        const state = leaf.getViewState();
        const view = leaf.view;
        const mode = state.state?.mode;
        const path = typeof state.state?.file === 'string' ? state.state.file : '';
        if (this.native.get(leaf) !== path) this.native.delete(leaf);
        if (this.automatic.get(leaf) !== path) this.automatic.delete(leaf);
        if (this.pending.has(leaf)) { this.reroute.add(leaf); return; }
        if (this.seen.get(leaf) !== path) this.seen.delete(leaf);
        if ((!path.endsWith('.md') && !path.endsWith('.cook')) || this.suspended.has(path)) return;
        const recognized = this.recognized(path, leaf);
        if (recognized === undefined) return;
        const fresh = this.seen.get(leaf) !== path;
        const reading = mode === 'preview';
        const wantsPreview = fresh
            ? this.defaultView() === 'preview' && this.native.get(leaf) !== path
            : reading;
        const type = state.type === 'markdown' && recognized
            ? wantsPreview ? 'cook'
                : state.state?.mode !== 'source' || state.state?.source !== true ? 'markdown' : null
            : state.type === 'cook' && !recognized && this.automatic.get(leaf) === path ? 'markdown' : null;
        if (!type) {
            this.seen.set(leaf, path);
            return;
        }
        this.pending.set(leaf, path);
        const isCurrent = () => {
            const current = leaf.getViewState();
            return !this.disposed && leaf.view === view && current.type === state.type && current.state?.file === path && !this.suspended.has(path)
                && current.state?.mode === mode
                && (type === 'cook' ? this.recognized(path, leaf) === true
                    && (reading || this.native.get(leaf) !== path)
                    : this.recognized(path, leaf) === recognized);
        };
        let retry = false;
        try {
            // 同時に発生した移動やメタデータ更新を待って対象を再確認する。
            await Promise.resolve();
            if (!isCurrent()) { retry = true; return; }
            if (type === 'cook') this.automatic.set(leaf, path);
            else this.automatic.delete(leaf);
            await this.switchView(leaf, type, path, isCurrent);
            const current = leaf.getViewState();
            if (current.type === type && current.state?.file === path) {
                // 移動先が確定した時点で既定の表示方法を適用済みにする。
                this.seen.set(leaf, path);
            } else if (isCurrent()) {
                // ビューが変わらなかった場合は切り替えを繰り返さない。
                this.automatic.delete(leaf);
                this.seen.set(leaf, path);
            } else {
                retry = true;
            }
        } catch (error) {
            this.automatic.delete(leaf);
            // 切り替えに失敗したら、メタデータの更新ごとに再試行しない。
            if (leaf.getViewState().state?.file === path) this.seen.set(leaf, path);
            this.onError(error);
        } finally {
            this.pending.delete(leaf);
            const queued = this.reroute.delete(leaf);
            if (retry || queued || leaf.getViewState().state?.file !== path) this.schedule(leaf);
        }
    }
}
