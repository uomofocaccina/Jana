export function transformDateToUnix(date) {
    if (!date) {
        return new Date().getTime();
    }
    return new Date(date).getTime();
}

export function writeLogsInPage(...args) {
    const log = args.map((x) => (typeof x === "string" ? x + " " : JSON.stringify(x) + " ")).join("");
    console.log(log);
    const logsContainer = document.getElementById("logs");
    if (logsContainer) {
        // Prepend current timestamp to each log entry.
        // Use textContent (not innerHTML) so log content — which may include
        // JSON.stringify'd user data (note/folder titles) that does NOT escape
        // < and > — cannot be interpreted as HTML (DOM XSS).
        let currentDate = new Date().toLocaleString();
        const entry = document.createElement("div");
        entry.textContent = currentDate + "-" + log;
        logsContainer.prepend(entry);
    }
}

// Embedded images are huge base64 strings: drop them before searching in a note
export function stripImageData(text) {
    return (text || "").replace(/data:image\/[^)\s"]*/g, "");
}

// First characters of a note, without markdown syntax
export function noteSnippet(text, maxLength) {
    const plain = (text || "")
        // Park escaped characters (\*) in the private use area, so they are not read as syntax
        .replace(/\\([!-/:-@[-`{-~])/g, (_, char) => String.fromCharCode(0xe000 + char.charCodeAt(0)))
        .replace(/!\[[^\]]*\]\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "")
        .replace(/<[^>]+>/g, "")
        .replace(/\[([^\]]+)\]\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "$1")
        .replace(/^\s*```.*$/gm, "")
        .replace(/^\s*(#{1,6}|>|[-*+])\s+/gm, "")
        .replace(/^\s*(?:\d+\.\s+)?\[[ xX]\]\s+/gm, "")
        .replace(/\*\*(\S|\S.*?\S)\*\*/g, "$1")
        .replace(/~~(\S|\S.*?\S)~~/g, "$1")
        .replace(/\*(\S|\S.*?\S)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/[\ue021-\ue07e]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xe000))
        .trim();
    return plain.slice(0, maxLength) + (plain.length > maxLength ? "…" : "");
}

// Markdown merges consecutive blank lines: keep the extra ones the way Toast UI writes them
export function keepBlankLines(text) {
    if (text.includes("```")) return text;
    return text.replace(/\n{3,}/g, (lines) => "\n\n" + "<br>\n".repeat(lines.length - 2));
}

export function looksLikeMarkdown(text) {
    return [
        /^#{1,6} \S/m, // heading
        /^\s*([-*+]|\d+\.) \S/m, // list
        /^> ?\S/m, // quote
        /\*\*\S(.*?\S)?\*\*/, // bold
        /~~\S(.*?\S)?~~/, // strike
        /(^|\s)([*_])[^\s*_]([^*_\n]*[^\s*_])?\2(?=[\s.,;:!?)]|$)/m, // italic
        /\[[^\]\n]+\]\([^)\s]+\)/, // link or image
        /`[^`\n]+`|^```/m, // code
    ].some((syntax) => syntax.test(text));
}
