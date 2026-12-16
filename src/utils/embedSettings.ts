/** 埋め込みは1列の閲覧専用表示。元の設定を変更せず、操作用タイマー、手順追跡、画像を無効にする。 */
import type { CooklangSettings } from '../settings';

export function embedSettings(base: CooklangSettings): CooklangSettings {
    return {
        ...base,
        enableStepTracking: false,
        showTimersInline: false,
        twoColumnLayout: false,
        showImages: false,
    };
}
