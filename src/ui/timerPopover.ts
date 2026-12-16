/** 時間選択欄が開いている間だけ、ボタンと画面内の操作可能な範囲を追跡する。 */
export function positionTimerPopover(popover: HTMLElement) {
    const anchor = popover.parentElement;
    if (!anchor) return;
    const doc = popover.ownerDocument;
    const win = doc.defaultView ?? window;
    const viewport = win.visualViewport;
    const columns = anchor.closest('.cook-cols');
    const preview = anchor.closest('.cook-preview-view');
    const pane = anchor.closest('.view-content');
    const bar = preview?.querySelector('.cook-bar');
    const menus = doc.querySelectorAll('.mobile-navbar, .mobile-toolbar, .status-bar');
    const gap = 6;

    const position = () => {
        const button = anchor.getBoundingClientRect();
        const column = columns?.getBoundingClientRect();
        const view = pane?.getBoundingClientRect();
        const recipe = preview?.getBoundingClientRect();
        const viewportLeft = viewport?.offsetLeft ?? 0;
        const viewportTop = viewport?.offsetTop ?? 0;
        const safeBottom = parseFloat(win.getComputedStyle(popover).getPropertyValue('--safe-area-inset-bottom')) || 0;
        const left = Math.max(viewportLeft, view?.left ?? 0, column?.left ?? gap);
        const right = Math.min(
            viewportLeft + (viewport?.width ?? win.innerWidth), view?.right ?? Infinity, column?.right ?? win.innerWidth - gap,
        );
        const top = Math.max(viewportTop, view?.top ?? 0, recipe?.top ?? 0, bar?.getBoundingClientRect().bottom ?? 0) + gap;
        let bottom = Math.min(
            viewportTop + (viewport?.height ?? win.innerHeight), win.innerHeight - safeBottom,
            view?.bottom ?? Infinity, recipe?.bottom ?? Infinity,
        );

        // テーマによってスクロール領域が異なり、モバイルのメニューは本文に重なる。
        popover.style.maxWidth = Math.max(0, right - left) + 'px';
        const width = popover.getBoundingClientRect().width;
        const x = Math.max(left, Math.min(button.left, right - width));
        menus.forEach(menu => {
            const rect = menu.getBoundingClientRect();
            if (rect.height && rect.right > x && rect.left < x + width && rect.bottom > top
                && win.getComputedStyle(menu).visibility !== 'hidden') {
                bottom = Math.min(bottom, rect.top);
            }
        });

        bottom -= gap;
        popover.style.maxHeight = Math.max(0, bottom - top) + 'px';
        const height = popover.getBoundingClientRect().height;
        const spaceBelow = bottom - button.bottom - gap;
        const spaceAbove = button.top - gap - top;
        const openAbove = height > spaceBelow && spaceAbove > spaceBelow;
        const preferredY = openAbove ? button.top - gap - height : button.bottom + gap;
        const y = Math.max(top, Math.min(preferredY, bottom - height));
        popover.style.left = (x - button.left) + 'px';
        popover.style.top = (y - button.top) + 'px';
    };

    position();
    const observer = win.ResizeObserver && new win.ResizeObserver(position);
    for (const element of [popover, anchor, columns, preview, pane, bar]) {
        if (element) observer?.observe(element);
    }
    menus.forEach(menu => {
        observer?.observe(menu);
        menu.addEventListener('transitionend', position);
    });
    win.addEventListener('resize', position);
    win.addEventListener('scroll', position, true);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    return {
        destroy() {
            observer?.disconnect();
            menus.forEach(menu => menu.removeEventListener('transitionend', position));
            win.removeEventListener('resize', position);
            win.removeEventListener('scroll', position, true);
            viewport?.removeEventListener('resize', position);
            viewport?.removeEventListener('scroll', position);
        },
    };
}
