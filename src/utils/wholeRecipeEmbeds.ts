/** ノート全体の埋め込みだけを対象にし、見出しやブロックの埋め込みは標準のままにする。 */
export async function wholeRecipeEmbedRoot(el: HTMLElement): Promise<HTMLElement | null> {
    // Obsidian が処理中の要素を DOM に挿入してから親をたどれるよう、
    // マイクロタスクを一つ待つ。
    await Promise.resolve();
    const root = el.closest<HTMLElement>('.internal-embed');
    const source = root?.getAttribute('src');
    return root && source && !source.includes('#') ? root : null;
}

/** 同じノートの複数の埋め込みを別々の DOM コンテナで管理する。 */
export class WholeRecipeEmbedRegistry {
    private owners = new WeakMap<HTMLElement, () => void>();

    claim(root: HTMLElement, cleanup: () => void): boolean {
        if (this.owners.has(root)) return false;
        this.owners.set(root, cleanup);
        return true;
    }

    release(root: HTMLElement, cleanup: () => void): void {
        if (this.owners.get(root) !== cleanup) return;
        this.owners.delete(root);
        cleanup();
    }
}
