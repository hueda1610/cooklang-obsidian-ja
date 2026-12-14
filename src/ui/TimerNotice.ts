import { Notice } from 'obsidian';

/** 閉じるまで残るタイマー通知。どの操作で閉じても同じ終了処理を行う。 */
export class TimerNotice extends Notice {
    private dismissed = false;
    private dismissButton: HTMLButtonElement;

    constructor(label: string, private readonly onDismiss: () => void) {
        const message = document.createDocumentFragment();
        const text = document.createElement('div');
        const timerName = label ? `タイマー「${label}」` : 'タイマー';
        text.textContent = `${timerName}が終了しました。`;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'cook-timer-notice-dismiss';
        button.textContent = '閉じる';
        button.setAttribute('aria-label', `${timerName}の通知を閉じる`);
        message.append(text, button);

        super(message, 0);
        this.dismissButton = button;
        button.onclick = () => this.hide();
    }

    public hide(): void {
        if (this.dismissed) return;
        this.dismissed = true;
        this.dismissButton.onclick = null;
        this.onDismiss();
        super.hide();
    }
}
