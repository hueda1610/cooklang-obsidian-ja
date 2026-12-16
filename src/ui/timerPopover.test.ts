// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { positionTimerPopover } from './timerPopover';

function box(parent: HTMLElement, name: string, rect: DOMRect) {
    const node = document.createElement('div');
    node.className = name;
    node.getBoundingClientRect = () => rect;
    parent.appendChild(node);
    return node;
}

function setup() {
    const pane = box(document.body, 'view-content', new DOMRect(0, 50, 390, 670));
    const preview = box(pane, 'cook-preview-view', new DOMRect(0, -250, 390, 1400));
    box(preview, 'cook-bar', new DOMRect(16, 50, 358, 50));
    const column = box(preview, 'cook-cols', new DOMRect(16, -100, 358, 1200));
    const anchor = box(column, 'cook-timer-range-anchor', new DOMRect(260, 420, 96, 52));
    const popup = box(anchor, 'cook-timer-range-popover', new DOMRect(0, 0, 280, 180));
    const top = () => anchor.getBoundingClientRect().top + parseFloat(popup.style.top);
    const left = () => anchor.getBoundingClientRect().left + parseFloat(popup.style.left);
    return { pane, preview, anchor, popup, top, left };
}

afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

describe('範囲タイマーの時間選択欄', () => {
    it.each(['mobile-navbar', 'mobile-toolbar', 'status-bar'])('%s に重なる場合だけ上に開く', (name) => {
        const { anchor, popup, top, left } = setup();
        const menu = box(document.body, name, new DOMRect(36, 610, 318, 80));
        const action = positionTimerPopover(popup)!;
        expect(top() + 180).toBeLessThan(anchor.getBoundingClientRect().top);
        expect(left() + 280).toBe(374);

        menu.getBoundingClientRect().y = 780;
        menu.dispatchEvent(new Event('transitionend'));
        expect(top()).toBeGreaterThan(anchor.getBoundingClientRect().bottom);
        action.destroy();
    });

    it('外側のペインの下端で折り返し、スクロールに追従する。閉じた後は再配置しない', () => {
        const { pane, anchor, popup, top } = setup();
        pane.getBoundingClientRect().height = 550;
        const action = positionTimerPopover(popup)!;
        expect(top() + 180).toBeLessThan(420);
        anchor.getBoundingClientRect().y = 160;
        pane.dispatchEvent(new Event('scroll'));
        expect(top()).toBeGreaterThan(212);
        const offset = popup.style.top;
        action.destroy();
        anchor.getBoundingClientRect().y = 420;
        window.dispatchEvent(new Event('resize'));
        expect(popup.style.top).toBe(offset);
    });

    it('表示中の画面が縮んだときも、固定バーと下端の間に選択欄を収める', () => {
        const viewport = Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 40, width: 390, height: 700 });
        vi.stubGlobal('visualViewport', viewport);
        const { anchor, popup, top } = setup();
        anchor.getBoundingClientRect().y = 174;
        const action = positionTimerPopover(popup)!;
        expect(top()).toBeGreaterThan(226);
        viewport.height = 290;
        viewport.dispatchEvent(new Event('resize'));
        expect(top()).toBeGreaterThan(100);
        expect(top() + 180).toBeLessThan(330);
        viewport.height = 210;
        viewport.dispatchEvent(new Event('resize'));
        expect(parseFloat(popup.style.maxHeight)).toBeLessThan(150);
        action.destroy();
    });

    it('端末の安全領域を除外し、欄と横に並ぶメニューは避けなくてよい', () => {
        const { popup, top } = setup();
        box(document.body, 'mobile-navbar', new DOMRect(0, 610, 70, 80));
        const action = positionTimerPopover(popup)!;
        expect(top()).toBeGreaterThan(472);
        popup.style.setProperty('--safe-area-inset-bottom', '130px');
        window.dispatchEvent(new Event('resize'));
        expect(top() + 180).toBeLessThan(420);
        action.destroy();
    });
});
