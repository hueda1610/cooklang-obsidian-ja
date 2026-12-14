// Dependabot のコミット本文には書き換えられない長い URL が含まれるため検査から除く。
export default {
  extends: ['@commitlint/config-conventional'],
  ignores: [(message) => /^Signed-off-by: dependabot\[bot\]/m.test(message)],
};
