import { describe, expect, it } from 'vitest';
import { compareVersions, releaseNotesForUpdate, releaseNotesSince } from './releaseNotes';

const changelog = `# 更新履歴

## [1.3.0](https://example.com/1.3.0) (2026-08-10)

### 新機能

* 最新の機能

## [1.2.0](https://example.com/1.2.0) (2026-08-01)

### 不具合の修正

* 前の版の修正

## 1.1.0

### 追加

* 最初の機能
`;

describe('compareVersions', () => {
    it('プレリリースを含めてセマンティックバージョンを比較する', () => {
        expect(compareVersions('1.3.0', '1.2.9')).toBeGreaterThan(0);
        expect(compareVersions('1.3.0-beta.2', '1.3.0-beta.10')).toBeLessThan(0);
        expect(compareVersions('1.3.0', '1.3.0-beta.10')).toBeGreaterThan(0);
        expect(compareVersions('not-a-version', '1.3.0')).toBeNull();
    });
});

describe('releaseNotesSince', () => {
    it('前回のバージョンが不明なら現行版の履歴だけを返す', () => {
        const notes = releaseNotesSince(changelog, '1.3.0');

        expect(notes).toContain('最新の機能');
        expect(notes).not.toContain('前の版の修正');
    });

    it('前回確認した後の未読の履歴をすべて返す', () => {
        const notes = releaseNotesSince(changelog, '1.3.0', '1.1.0');

        expect(notes).toContain('最新の機能');
        expect(notes).toContain('前の版の修正');
        expect(notes).not.toContain('最初の機能');
    });

    it('リンク付きの見出しも旧形式の見出しも日本語の本文ごと残す', () => {
        const notes = releaseNotesSince(changelog, '1.2.0', '1.0.0');

        expect(notes).toContain('## [1.2.0](https://example.com/1.2.0) (2026-08-01)');
        expect(notes).toContain('### 不具合の修正\n\n* 前の版の修正');
        expect(notes).toContain('## 1.1.0\n\n### 追加\n\n* 最初の機能');
        expect(notes).not.toContain('最新の機能');
    });

    it('同じバージョンの再適用やダウングレードなら履歴を返さない', () => {
        expect(releaseNotesSince(changelog, '1.3.0', '1.3.0')).toBeNull();
        expect(releaseNotesSince(changelog, '1.2.0', '1.3.0')).toBeNull();
    });

    it('現行版の履歴がなければ null を返す', () => {
        expect(releaseNotesSince(changelog, '2.0.0', '1.1.0')).toBeNull();
    });
});

describe('releaseNotesForUpdate', () => {
    it('初回インストールでは更新履歴を表示しない', () => {
        expect(releaseNotesForUpdate(changelog, '1.3.0', undefined, true)).toBeNull();
    });

    it('前回のバージョンを記録しない旧版から更新したら現行版の履歴を表示する', () => {
        const notes = releaseNotesForUpdate(changelog, '1.3.0', undefined, false);

        expect(notes).toContain('最新の機能');
        expect(notes).not.toContain('前の版の修正');
    });
});
