import mainCss, { first, second } from "./main.module.css";
import composedOnlyCss, { composedOnly } from "./composed-only.module.css";
import conditionalCss from "./conditional.module.css";

function toCssText(value) {
  if (EXPORT_TYPE === "css-style-sheet") {
    expect(value).toBeInstanceOf(CSSStyleSheet);
    return Array.from(value.cssRules)
      .map(rule => rule.cssText)
      .join("\n");
  }
  expect(typeof value).toBe("string");
  return value;
}

function countOccurrences(text, needle) {
  return text.split(needle).length - 1;
}

it("should inline composed and ICSS-imported CSS in cascade order before the importer", () => {
  expect(first).toBe("first y js-token");
  expect(second).toBe("second x leaf y first y js-token");
  expect(composedOnly).toBe("composedOnly x leaf");
  expect(globalThis.__textComposesJsEval).toBe(1);

  const css = toCssText(mainCss);

  expect(countOccurrences(css, "color: purple")).toBe(1);
  expect(countOccurrences(css, "color: orange")).toBe(1);
  expect(countOccurrences(css, "color: red")).toBe(1);
  expect(countOccurrences(css, "color: blue")).toBe(1);
  expect(countOccurrences(css, "rgb(1, 2, 3)")).toBe(1);
  expect(countOccurrences(css, "color: green")).toBe(1);
  expect(css).toContain("assets/icon.svg");

  const importedIndex = css.indexOf("color: purple");
  const leafIndex = css.indexOf("color: orange");
  const xIndex = css.indexOf("color: red");
  const yIndex = css.indexOf("color: blue");
  const varsIndex = css.indexOf("rgb(1, 2, 3)");
  const mainIndex = css.indexOf("color: green");

  expect(importedIndex).toBeLessThan(leafIndex);
  expect(leafIndex).toBeLessThan(xIndex);
  expect(xIndex).toBeLessThan(yIndex);
  expect(yIndex).toBeLessThan(varsIndex);
  expect(varsIndex).toBeLessThan(mainIndex);
});

it("should inline composed CSS and resolve asset urls even without @import", () => {
  const css = toCssText(composedOnlyCss);

  expect(countOccurrences(css, "color: orange")).toBe(1);
  expect(countOccurrences(css, "color: red")).toBe(1);
  expect(countOccurrences(css, "color: teal")).toBe(1);
  expect(css).toContain("assets/icon.svg");

  const leafIndex = css.indexOf("color: orange");
  const xIndex = css.indexOf("color: red");
  const composedOnlyIndex = css.indexOf("color: teal");

  expect(leafIndex).toBeLessThan(xIndex);
  expect(xIndex).toBeLessThan(composedOnlyIndex);
});

it("should preserve enclosing import conditions and deduplicate per condition context", () => {
  const css =
    EXPORT_TYPE === "css-style-sheet"
      ? (expect(conditionalCss).toBeInstanceOf(CSSStyleSheet),
        conditionalCss._cssText)
      : (expect(typeof conditionalCss).toBe("string"), conditionalCss);

  expect(countOccurrences(css, "color: coral")).toBe(4);
  expect(countOccurrences(css, "color: gold")).toBe(4);
  expect(countOccurrences(css, "color: crimson")).toBe(2);
  expect(countOccurrences(css, "color: darkred")).toBe(2);
  expect(countOccurrences(css, "color: navy")).toBe(1);
  expect(countOccurrences(css, "color: black")).toBe(1);

  // Nested `@media (min-width: 600px)`, composed `.shared`, and importer `.condPrintA`
  // stay grouped inside one `@media print` wrapper.
  expect(css).toMatch(
    /@media print\s*\{\s*@media \(min-width: 600px\)\s*\{\s*\.nested\s*\{[^}]*color: gold[^}]*\}\s*\}\s*\.shared\s*\{[^}]*color: coral[^}]*\}\s*\.condPrintA\s*\{[^}]*color: crimson[^}]*\}\s*\}/
  );
  // Same for `layer(theme) supports(display: grid) screen`.
  expect(css).toMatch(
    /@media screen\s*\{\s*@supports \(display: grid\)\s*\{\s*@layer theme\s*\{\s*@media \(min-width: 600px\)\s*\{\s*\.nested\s*\{[^}]*color: gold[^}]*\}\s*\}\s*\.shared\s*\{[^}]*color: coral[^}]*\}\s*\.condScreen\s*\{[^}]*color: navy[^}]*\}\s*\}\s*\}\s*\}/
  );
  // Each anonymous `@import ... layer` keeps composed rules and importer inside
  // a single anonymous `@layer { ... }` block, and separate anonymous layers do
  // not deduplicate shared composed targets across layers.
  expect(css.match(/@layer\s*\{/g)).toHaveLength(2);
  expect(css).toMatch(
    /@layer\s*\{\s*@media \(min-width: 600px\)\s*\{\s*\.nested\s*\{[^}]*color: gold[^}]*\}\s*\}\s*\.shared\s*\{[^}]*color: coral[^}]*\}\s*\.condPrintA\s*\{[^}]*color: crimson[^}]*\}\s*\}/
  );
  expect(css).toMatch(
    /@layer\s*\{\s*@media \(min-width: 600px\)\s*\{\s*\.nested\s*\{[^}]*color: gold[^}]*\}\s*\}\s*\.shared\s*\{[^}]*color: coral[^}]*\}\s*\.condPrintB\s*\{[^}]*color: darkred[^}]*\}\s*\}/
  );
  // Ensure composed rules did not leak outside their enclosing @media blocks.
  expect(css.trimStart().startsWith("@media print")).toBe(true);
});
