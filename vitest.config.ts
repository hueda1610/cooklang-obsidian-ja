import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';

export default defineConfig({
    plugins: [svelte(), svelteTesting({ autoCleanup: false })],
    resolve: {
        // 公開版の Obsidian パッケージは型定義のみ。
        // 単体テストで必要な実行時の API をここで補う。
        alias: {
            obsidian: fileURLToPath(new URL('./src/test/obsidianMock.ts', import.meta.url)),
        },
    },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
    },
});
