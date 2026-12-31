import Editor from "@toast-ui/editor";
import "@toast-ui/editor/dist/toastui-editor.css";
import { closeHistory } from "prosemirror-history";
import { keepBlankLines, looksLikeMarkdown } from "./utility.js";

let editor = null;
// Text as stored in the DB, and the same text as the editor gives it back when nothing was edited
let originalText = "";
let untouchedText = "";

const container = document.getElementById("notatext");
container.addEventListener("click", openLink, true);
container.addEventListener("paste", pasteMarkdown, true);
container.addEventListener("keydown", leaveCodeBlock, true);
container.addEventListener("click", clickBelowCodeBlock);

// A new editor for every note, otherwise undo (Ctrl+Z) would bring back the text of the previous one
export function openEditor(text, options) {
    originalText = text || "";
    createEditor("wysiwyg", options);
    // The visual mode drops what it cannot represent (e.g. <unknown> tags): show those notes as markdown
    if (lettersOf(editor.getMarkdown()) !== lettersOf(originalText)) createEditor("markdown", options);
    untouchedText = editor.getMarkdown();
}

// An untouched note keeps its exact text, not the one normalized by the editor
export function getNoteText() {
    const text = editor.getMarkdown();
    return text === untouchedText ? originalText : text;
}

function lettersOf(text) {
    return text.replace(/<br\s*\/?>/gi, "").replace(/[^\p{L}\p{N}]/gu, "");
}

function toolbarItems() {
    const styles = ["heading", "bold", "italic", "strike"];
    const code = { name: "codeblock", tooltip: "Code block", command: "codeBlock", state: "codeBlock", className: "jana-tool fa-solid fa-code" };
    const clear = { name: "clear", tooltip: "Clear formatting", command: "clearFormatting", className: "jana-tool jana-clear fa-solid fa-text-slash" };
    const lists = ["ul", "ol", "task", code];
    const inserts = ["link", "image"];
    const markdown = [{ name: "markdown", tooltip: "Show markdown", command: "toggleMarkdown", text: "MD", className: "jana-tool jana-md" }];
    // What does not fit goes in the "..." menu starting from the end: on small screens let it be the lists.
    // One group, because next to a divider Toast UI moves the wrong button
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    return isMobile ? [[...styles, ...inserts, ...markdown, ...lists, clear]] : [[...styles, clear], lists, inserts, markdown];
}

function createEditor(mode, { maxImageSide, maxNoteLength, onError }) {
    editor?.destroy();
    const newEditor = new Editor({
        el: container,
        initialEditType: mode,
        initialValue: mode === "wysiwyg" ? keepBlankLines(originalText) : originalText,
        previewStyle: "tab",
        height: "auto",
        minHeight: "10em",
        autofocus: false,
        hideModeSwitch: true,
        usageStatistics: false, // it would send the hostname to Google Analytics
        linkAttributes: { target: "_blank", rel: "noopener noreferrer" },
        toolbarItems: toolbarItems(),
        hooks: {
            addImageBlobHook: async (blob, insert) => {
                try {
                    const url = await shrinkImage(blob, maxImageSide);
                    if (editor !== newEditor) return; // another note was opened in the meantime
                    if (newEditor.getMarkdown().length + url.length > maxNoteLength) {
                        onError("Image not added: the note would be too big.");
                        return;
                    }
                    insert(url, "image");
                } catch (error) {
                    console.error("Error reading image:", error);
                    onError("Image not added: unreadable file.");
                }
            },
        },
    });
    editor = newEditor;

    newEditor.addCommand("wysiwyg", "toggleMarkdown", () => {
        newEditor.changeMode("markdown");
        return true;
    });
    newEditor.addCommand("markdown", "toggleMarkdown", () => {
        newEditor.changeMode("wysiwyg");
        return true;
    });
    newEditor.addCommand("wysiwyg", "clearFormatting", clearFormatting);
    newEditor.addCommand("markdown", "clearFormatting", () => false); // the symbols are plain text there
    newEditor.on("changeMode", () => clearHistory(newEditor));
    clearHistory(newEditor);
}

// Toast UI records the loading of the text as an edit: without this, undo would empty the note
function clearHistory(target) {
    const { view } = target.isMarkdownMode() ? target.mdEditor : target.wwEditor;
    const { doc, selection, plugins } = view.state;
    view.updateState(view.state.constructor.create({ doc, selection, plugins }));
}

async function shrinkImage(blob, maxSide) {
    const image = await createImageBitmap(blob);
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff"; // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
}

function openLink(event) {
    const link = event.target.closest?.(".toastui-editor-ww-container a[href]");
    if (!link || !window.getSelection().isCollapsed) return;
    event.preventDefault();
    let href = link.getAttribute("href").trim();
    if (!/^[a-z][a-z\d+.-]*:/i.test(href)) href = "https://" + href;
    // Toast UI does not filter javascript: links
    if (/^(https?|mailto):/i.test(href)) window.open(href, "_blank", "noopener,noreferrer");
}

// Toast UI leaves a code block only with the down arrow, missing on phones: do it also with Enter after two empty lines
function leaveCodeBlock(event) {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || !editor.isWysiwygMode()) return;
    if (!event.target.closest?.(".toastui-editor-ww-container .ProseMirror")) return;
    const view = editor.wwEditor.view;
    const { $from, empty } = view.state.selection;
    const block = $from.parent;
    if (!empty || !block.type.spec.code || $from.parentOffset !== block.content.size || !block.textContent.endsWith("\n\n")) return;
    event.preventDefault();
    event.stopPropagation();
    addLineAt(view, $from.after() - 2, view.state.tr.delete($from.pos - 2, $from.pos));
}

// Same with a click in the empty space under a code block that ends the note
function clickBelowCodeBlock(event) {
    if (!editor.isWysiwygMode() || !event.target.closest?.(".toastui-editor-ww-container")) return;
    const view = editor.wwEditor.view;
    const { doc, tr } = view.state;
    if (!doc.lastChild.type.spec.code || event.clientY <= view.dom.lastElementChild.getBoundingClientRect().bottom) return;
    addLineAt(view, doc.content.size, tr);
}

function addLineAt(view, position, tr) {
    tr.insert(position, view.state.schema.nodes.paragraph.create());
    // The selection can be of any type here: near() always gives a cursor
    tr.setSelection(view.state.selection.constructor.near(tr.doc.resolve(position + 1)));
    view.dispatch(tr.scrollIntoView());
    view.focus();
}

// Turns the selected blocks, or the one with the cursor, into plain paragraphs. Images and tables stay
function clearFormatting(_, state, dispatch, view) {
    const { selection, tr } = state;
    const { $from, empty } = selection;
    const from = empty ? $from.start() : selection.from;
    const to = empty ? $from.end() : selection.to;
    tr.removeMark(from, to).setStoredMarks([]);

    const oldBlocks = [];
    const blocks = [];
    let start = 0;
    tr.doc.forEach((node, pos) => {
        if (pos + node.nodeSize <= from || pos >= to + 1) return;
        if (!oldBlocks.length) start = pos;
        oldBlocks.push(node);
        blocks.push(...plainBlocks(node, pos, from, to));
    });

    if (blocks.some(({ node }, i) => node !== oldBlocks[i])) {
        const nodes = blocks.map(({ node }) => node);
        const sizeOf = (list) => list.reduce((size, node) => size + node.nodeSize, start);
        const isPlain = blocks.map(({ plain }) => plain);
        tr.replaceWith(start, sizeOf(oldBlocks), nodes);
        // Keep the converted text selected, or the cursor at its end
        const last = selection.constructor.near(tr.doc.resolve(sizeOf(nodes.slice(0, isPlain.lastIndexOf(true) + 1)) - 1), -1);
        const first = tr.doc.resolve(sizeOf(nodes.slice(0, isPlain.indexOf(true))) + 1);
        tr.setSelection(empty ? last : last.constructor.between(first, last.$to));
    }
    dispatch(tr);
    view.focus();
    return true;
}

// The blocks that replace a node: selected text comes out of lists and quotes, the rest stays inside them
function plainBlocks(node, pos, from, to) {
    const { paragraph } = node.type.schema.nodes;
    if (node.isTextblock) {
        const start = pos + 1;
        const end = start + node.content.size;
        const isSelected = start === end ? from <= start && to >= start : from < end && to > start;
        if (!isSelected) return [{ node, plain: false }];
        if (node.type === paragraph) return [{ node, plain: true }];
        if (!node.type.spec.code) return [{ node: paragraph.create(null, node.content), plain: true }];
        // Markdown drops the spaces at the start of a line, and would read what follows as syntax: make them non-breaking
        const lines = node.textContent.split("\n").map((line) => line.replace(/^[ \t]+/, (indent) => indent.replace(/\t/g, "    ").replace(/ /g, "\u00a0")));
        return lines.map((line) => ({ node: paragraph.create(null, line ? node.type.schema.text(line) : null), plain: true }));
    }
    if (node.isLeaf || node.type.name === "table") return [{ node, plain: false }];

    const children = [];
    node.forEach((child, offset) => children.push(...plainBlocks(child, pos + 1 + offset, from, to)));
    if (!children.some(({ plain }) => plain)) return [{ node, plain: false }];

    const fits = (nodes) => node.type.validContent(node.content.constructor.from(nodes));
    const result = [];
    let kept = [];
    const closeKept = () => {
        if (kept.length) result.push({ node: node.copy(node.content.constructor.from(kept)), plain: false });
        kept = [];
    };
    for (const child of children) {
        // A nested list whose own item was cleared does not fit here anymore: it comes out too
        if (!child.plain && fits([...kept, child.node])) {
            kept.push(child.node);
        } else {
            closeKept();
            if (!child.plain && fits([child.node])) kept.push(child.node);
            else result.push(child);
        }
    }
    closeKept();
    return result;
}

// Toast UI pastes markdown as literal text: in visual mode turn it into formatted text
function pasteMarkdown(event) {
    if (!editor.isWysiwygMode() || !event.target.closest?.(".toastui-editor-ww-container")) return;
    const view = editor.wwEditor.view;
    const text = event.clipboardData?.getData("text/plain") || "";
    // Code editors also copy an HTML version with colors only: that is still plain markdown
    const isRichHtml = /<(h[1-6]|strong|b|em|i|a|s|del|ul|ol|table|blockquote|img)[\s>]/i.test(event.clipboardData?.getData("text/html") || "");
    if (isRichHtml || view.state.selection.$from.parent.type.spec.code || !looksLikeMarkdown(text)) return;

    event.preventDefault();
    event.stopPropagation();

    const converter = new Editor({
        el: document.createElement("div"),
        initialEditType: "wysiwyg",
        initialValue: text,
        autofocus: false,
        usageStatistics: false,
    });
    const html = converter.getHTML();
    converter.destroy();

    // Two separate undo steps: the first undo gives back the literal text
    const from = view.state.selection.from;
    view.dispatch(closeHistory(view.state.tr));
    view.pasteText(text);
    const { tr, selection } = view.state;
    view.dispatch(closeHistory(tr.setSelection(selection.constructor.create(tr.doc, from, selection.to))));
    view.pasteHTML(html);
}
