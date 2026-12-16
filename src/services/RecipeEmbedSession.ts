import type { CooklangRecipe } from '@cooklang/cooklang';
import type { EmbedRenderState, RecipeRenderModel } from '../ui/types';

export interface RecipeEmbedHost {
    read(): Promise<string>;
    initialize(): Promise<void>;
    parse(source: string): CooklangRecipe;
    model(recipe: CooklangRecipe): RecipeRenderModel;
    publish(state: EmbedRenderState): void;
}

/** 削除済みの埋め込みや古い解析結果で最新の表示を上書きしない。 */
export class RecipeEmbedSession {
    private revision = 0;
    private disposed = false;

    constructor(private host: RecipeEmbedHost) {}

    async refresh(): Promise<void> {
        if (this.disposed) return;
        const revision = ++this.revision;
        const publish = (state: EmbedRenderState) => {
            if (!this.disposed && this.revision === revision) this.host.publish(state);
        };
        publish({ status: 'loading' });
        let source = '';
        let message = 'レシピを読み込めませんでした。';
        try {
            source = await this.host.read();
            if (!source.trim()) {
                publish({ status: 'empty' });
                return;
            }
            message = 'Cooklang パーサーを読み込めませんでした。';
            await this.host.initialize();
            if (this.disposed || this.revision !== revision) return;
            message = 'レシピを解析できませんでした。';
            const recipe = this.host.parse(source);
            publish({ status: 'ready', model: this.host.model(recipe) });
        } catch {
            publish({ status: 'error', source, message });
        }
    }

    dispose(): void { this.disposed = true; this.revision++; }
}
