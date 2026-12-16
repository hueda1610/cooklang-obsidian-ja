import { expect, it } from 'vitest';
import { PDFDocument, PDFName } from 'pdf-lib';
import { declareOpenTypeFont } from './pdfFont';

it('OpenType の全体埋め込みではデータを変えず、宣言と参照をそろえる', async () => {
    const { context } = await PDFDocument.create();
    const stream = context.stream('OTTO');
    const ref = context.register(stream);
    const descriptor = context.obj({ FontFile2: ref });
    const cid = context.obj({
        Subtype: 'CIDFontType2', CIDToGIDMap: 'Identity',
        FontDescriptor: context.register(descriptor),
    });
    const font = context.obj({ DescendantFonts: [context.register(cid)] });
    declareOpenTypeFont(font);
    declareOpenTypeFont(font);
    expect(descriptor.get(PDFName.of('FontFile2'))).toBeUndefined();
    expect(descriptor.get(PDFName.of('FontFile3'))).toBe(ref);
    expect(stream.dict.get(PDFName.of('Subtype'))).toBe(PDFName.of('OpenType'));
    expect(cid.get(PDFName.of('Subtype'))).toBe(PDFName.of('CIDFontType0'));
    expect(cid.get(PDFName.of('CIDToGIDMap'))).toBeUndefined();
});
