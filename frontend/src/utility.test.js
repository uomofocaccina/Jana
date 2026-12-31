// Run with: node --test src/utility.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { keepBlankLines, looksLikeMarkdown, noteSnippet, stripImageData } from "./utility.js";

test("noteSnippet removes markdown syntax from the preview", () => {
    const cases = [
        ["testo normale", "testo normale"],
        ["**Comprare** il ~~latte~~ *pane*", "Comprare il latte pane"],
        ["**~~tutto~~**", "tutto"],
        ["# Lista spesa", "Lista spesa"],
        ["Vedi [il sito](https://esempio.it)", "Vedi il sito"],
        ["[a](https://b.it/c_(d)) e", "a e"],
        ["![foto](data:image/jpeg;base64,AAAA) Scontrino", "Scontrino"],
        ["a<br>b <b>c</b>", "ab c"],
        ["\\*\\*ciao\\*\\*", "**ciao**"],
        ["2 * 3 * 4 snake_case_name", "2 * 3 * 4 snake_case_name"],
        ["", ""],
        [undefined, ""],
    ];
    for (const [input, expected] of cases) assert.equal(noteSnippet(input, 60), expected);
    assert.equal(noteSnippet("x".repeat(61), 60), "x".repeat(60) + "…");
});

test("looksLikeMarkdown only accepts markdown syntax", () => {
    for (const s of ["**ciao**", "# Titolo", "a\n## b", "*ciao* a", "~~no~~", "[a](https://b.it)", "- uno\n- due", "1. uno", "> cit", "`x`"])
        assert.equal(looksLikeMarkdown(s), true, s);
    for (const s of ["ciao", "2 * 3 * 4", "#hashtag", "snake_case_name", "a - b", "https://b.it/a_b_c", ""]) assert.equal(looksLikeMarkdown(s), false, s);
});

test("keepBlankLines only touches extra blank lines", () => {
    assert.equal(keepBlankLines("a\nb\n\nc\n\n\n\nd"), "a\nb\n\nc\n\n<br>\n<br>\nd");
});

test("stripImageData drops only embedded image bytes", () => {
    assert.equal(stripImageData("a ![x](data:image/jpeg;base64,abc/+=) b"), "a ![x]() b");
});

test("noteSnippet hides checkboxes and code fences", () => {
    assert.equal(noteSnippet("* [ ] latte\n* [x] pane", 60), "latte\npane");
    assert.equal(noteSnippet("```js\nlet a = 1;\n```", 60), "let a = 1;");
});
