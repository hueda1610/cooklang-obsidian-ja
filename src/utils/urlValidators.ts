/** 外部リンクには HTTP と HTTPS だけを許可する。 */

/** 前後の空白を取り除いて URL を検証する。 */
export function getSafeExternalUrl(value: unknown): string | null {
    if (typeof value !== 'string') return null;

    const candidate = value.trim();
    if (!candidate) return null;

    try {
        const url = new URL(candidate);
        return url.protocol === 'http:' || url.protocol === 'https:'
            ? candidate
            : null;
    } catch {
        return null;
    }
}
