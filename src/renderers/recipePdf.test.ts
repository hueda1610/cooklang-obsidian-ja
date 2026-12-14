import { afterEach, expect, it, vi } from 'vitest';
import { PDFDocument, PDFFont, PDFPage } from 'pdf-lib';
import { CooklangParser } from '@cooklang/cooklang';
import { createPdf } from './recipePdf';

const parser = new CooklangParser();
const render = async (text: string, title = 'Tea') => {
    const [recipe] = parser.parse(text);
    recipe.title = title;
    return PDFDocument.load(await createPdf({ recipe, file: null }));
};
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

// 日本語の行は Helvetica で描けないので、画像化直前の文字列と強調範囲を記録する。
function mockCanvas() {
    const svg: string[] = [], painted: string[] = [];
    vi.stubGlobal('Image', class { src = ''; async decode() { svg.push(decodeURIComponent(this.src.split(',')[1])); } });
    const ctx = { direction: '', measureText: (s: string) => ({ width: [...s].length * 15 }), drawImage() {},
        fillText(s: string) { painted.push(this.direction + ':' + s); } };
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx,
        toDataURL: () => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==' }) });
    return { svg, painted };
}

it.each([
    ['Steep for ~{3-5%minutes}.', '3〜5分'],
    ['Stir gently gently gently gently gently gently for ~{1%minute} to ~{2%minutes}.', '1分 to 2分'],
    ['Stir well well well well well well well well for 1 minute to ~{2%minutes}.', '1 minute to 2分'],
    ['@豆腐{1%丁}を弱火で~{10-15%min}煮る。', '10〜15分'],
])('タイマーの範囲を同じ行にまとめて強調する %s', async (source, expected) => {
    const { svg, painted } = mockCanvas();
    const pdf = await render(source);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe('Tea');
    expect(pdf.getCreator()).toBe('Cooklang エディタ');
    expect(painted).toEqual(expect.arrayContaining(['ltr:材料', 'ltr:分量', 'ltr:作り方']));
    const marked = svg.map(line => Array.from(
        line.matchAll(/<tspan font-weight="700" fill="rgb\(79,102,122\)">([^<]*)<\/tspan>/g),
        match => match[1],
    ).join(''));
    expect(marked).toContain(expected);
});

it('本文の英数字は内蔵フォントでテキストとして出力する', async () => {
    mockCanvas();
    const draw = vi.spyOn(PDFPage.prototype, 'drawText');
    await render('Add @flour{100%g}.');
    expect(draw.mock.calls).toContainEqual(['Add ', expect.objectContaining({
        font: expect.objectContaining({ name: 'Helvetica' }),
    })]);
    expect(draw.mock.calls).toContainEqual(['flour', expect.objectContaining({
        font: expect.objectContaining({ name: 'Helvetica-Bold' }),
    })]);
});

it('フォントが読めない場合は設定での対処方法を伝える', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const [recipe] = parser.parse('水を沸かす。');
    await expect(createPdf({ recipe, file: null }, { regular: new Uint8Array([1, 2]) }))
        .rejects.toThrow('設定の「PDFの書き出し」で保管庫内の日本語対応フォント');
});

it.each(['豆腐', 'flour'])('見出し、双方向表示、代替描画時も強調を維持する %s', async name => {
    const { svg, painted } = mockCanvas();
    const draw = vi.spyOn(PDFPage.prototype, 'drawImage');
    const coverage = PDFFont.prototype.getCharacterSet;
    vi.spyOn(PDFFont.prototype, 'getCharacterSet').mockImplementation(function(this: PDFFont) {
        return coverage.call(this).filter(code => this.name !== 'Helvetica-Bold' || code !== 'f'.charCodeAt(0));
    });
    const arabic = 'اخلط الدقيق مع الماء.';
    const pdf = await render('Cook @' + name + '{100%g} for ~{3-5%minutes}.\n\n' + Array(90).fill(arabic).join('\n\n'), '麻婆豆腐');
    expect(pdf.getPageCount()).toBeGreaterThan(1);
    expect(painted).toEqual(expect.arrayContaining(['rtl:' + arabic, 'ltr:麻婆豆腐']));
    expect(new Set(draw.mock.contexts).size).toBe(pdf.getPageCount());
    const method = svg.find(s => s.includes('Cook '));
    expect(method).toContain('font-weight="700" fill="rgb(74,59,51)">' + name);
    expect(method).toContain('font-weight="700" fill="rgb(79,102,122)">3〜5分');
    expect(method).toContain('direction="ltr"');
});

it('同じ行の左に材料名、右に分量を描画する', async () => {
    mockCanvas();
    const draw = vi.spyOn(PDFPage.prototype, 'drawText');
    await render('Add @flour{100%g}.');
    const column = (text: string) => draw.mock.calls.find(([value]) => value === text)?.[1];
    const name = column('flour'), amount = column('100 g');
    expect(name?.x).toBeLessThan(amount!.x!);
    expect(name?.y).toBe(amount?.y);
});
