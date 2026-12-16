import { StreamLanguage } from "@codemirror/language"
import { tagHighlighter, tags as t } from "@lezer/highlight"
import { japaneseQuantity } from "../../utils/japaneseQuantities"

export const cooklangHighlighter = tagHighlighter([
  {tag: t.variableName, class: "cook-token-ingredient"},
  {tag: t.keyword, class: "cook-token-cookware"},
  {tag: t.number, class: "cook-token-timer"},
  {tag: t.comment, class: "cook-token-comment"},
  {tag: t.meta, class: "cook-token-meta"},
  {tag: t.unit, class: "cook-token-unit"}
])

// 波括弧の中を変換せず、前置・後置どちらの単位にも原文上の位置で色を付ける。
function unitRange(line: string, start: number, kind: 'ingredient' | 'timer' | null, units?: string[]) {
  const end = line.indexOf('}', start);
  if (end < 0) return null;
  const raw = line.slice(start, end);
  const separator = raw.indexOf('%');
  if (separator >= 0) return { from: start + separator + 1, to: end };
  const unit = kind && japaneseQuantity(raw, kind, units)?.unit;
  if (!unit) return null;
  const from = start + raw.indexOf(unit);
  return { from, to: from + unit.length };
}

export const createCookLanguage = (units?: string[]) => StreamLanguage.define({
  name: "cooklang",

  startState() {
    return {
      inFrontmatter: false,
      inComment: false,
      unit: null as ReturnType<typeof unitRange>
    };
  },

  token(stream, state) {
    const sol = stream.sol();
    if (sol) {
      state.unit = null;
      stream.eatSpace();
    }

    if (sol && !state.inComment && stream.match(state.inFrontmatter ? /^(?:---|\.\.\.)\s*$/ : /^---\s*$/)) {
      state.inFrontmatter = !state.inFrontmatter;
      return "meta";
    }
    if (state.inFrontmatter) {
      stream.skipToEnd();
      return "meta";
    }

    // ブロックコメントが行の途中で終わる場合は、その直後から色分けを再開する。
    if (state.inComment || stream.match(/^\[-/)) {
      const end = stream.string.indexOf('-]', stream.pos);
      state.inComment = end === -1;
      stream.pos = state.inComment ? stream.string.length : end + 2;
      return "comment";
    }
    if (sol && stream.match(/^>>/)) {
      stream.skipToEnd();
      return "meta";
    }
    if (stream.match(/^--/) || (sol && stream.match(/^>/))) {
      stream.skipToEnd();
      return "comment";
    }

    if (state.unit && stream.pos === state.unit.from && stream.pos < state.unit.to) {
      stream.pos = state.unit.to;
      return "unit";
    }
    if (stream.match(/^\\./)) return null;

    // 波括弧のない名前は日本語の文字・数字や結合文字も一語として扱う。
    if (stream.match(/^@[^@#~{}]+(?=\{)/) || stream.match(/^@[\p{L}\p{N}][\p{L}\p{N}\p{M}_]*/u)) {
      if (stream.peek() === '{') state.unit = unitRange(stream.string, stream.pos + 1, 'ingredient', units);
      return "variable";
    }
    if (stream.match(/^#[^@#~{}]+(?=\{)/) || stream.match(/^#[\p{L}\p{N}][\p{L}\p{N}\p{M}_]*/u)) {
      if (stream.peek() === '{') state.unit = unitRange(stream.string, stream.pos + 1, null);
      return "keyword";
    }
    if (stream.match(/^~[^@#~{}]*(?=\{)/) || stream.match(/^~[\p{L}\p{N}][\p{L}\p{N}\p{M}_]*/u)) {
      if (stream.peek() === '{') state.unit = unitRange(stream.string, stream.pos + 1, 'timer');
      return "number";
    }

    stream.next();
    return null;
  }
});

export const cooklang = createCookLanguage();
