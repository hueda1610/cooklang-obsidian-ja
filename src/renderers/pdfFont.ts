import { PDFArray, PDFDict, PDFName, PDFStream } from 'pdf-lib';

const key = PDFName.of;

/**
 * pdf-lib 1.17.1 が CFF を含む OpenType 全体を TrueType として宣言する場合の補正。
 * PDF 閲覧ソフトが実データと異なる形式で読まないようフォント辞書をそろえる。
 */
export function declareOpenTypeFont(font: PDFDict): void {
    const cid = font.lookup(key('DescendantFonts'), PDFArray).lookup(0, PDFDict);
    const descriptor = cid.lookup(key('FontDescriptor'), PDFDict);
    const file = descriptor.get(key('FontFile2'));
    if (file) {
        descriptor.set(key('FontFile3'), file);
        descriptor.delete(key('FontFile2'));
    }
    const stream = descriptor.lookup(key('FontFile3'), PDFStream);
    stream.dict.set(key('Subtype'), key('OpenType'));
    cid.set(key('Subtype'), key('CIDFontType0'));
    cid.delete(key('CIDToGIDMap'));
}
