import { EditorSelection, type ChangeSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

export type FormatCommand =
  | "heading"
  | "bold"
  | "italic"
  | "strike"
  | "code"
  | "link"
  | "image"
  | "bullet"
  | "number"
  | "task"
  | "quote"
  | "codeblock"
  | "table"
  | "rule";

const LIST_MARK = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d+[.)] )/;

/** Rewrites every selected line; blank lines are skipped unless alone. */
function mapLines(view: EditorView, map: (text: string, index: number) => string): void {
  const { state } = view;
  const { from, to } = state.selection.main;
  const first = state.doc.lineAt(from).number;
  const last = state.doc.lineAt(to).number;
  const changes: ChangeSpec[] = [];
  let index = 0;
  for (let n = first; n <= last; n++) {
    const line = state.doc.line(n);
    if (first !== last && line.text.trim() === "") continue;
    const next = map(line.text, index);
    index += 1;
    if (next !== line.text) changes.push({ from: line.from, to: line.to, insert: next });
  }
  const tr = state.update({ changes });
  const end = tr.newDoc.line(last).to;
  view.dispatch(tr);
  view.dispatch({ selection: { anchor: end } });
}

function selectedLines(view: EditorView): string[] {
  const { state } = view;
  const { from, to } = state.selection.main;
  const text = state.sliceDoc(state.doc.lineAt(from).from, state.doc.lineAt(to).to);
  return text.split("\n").filter((line, _i, all) => all.length === 1 || line.trim() !== "");
}

function toggleList(view: EditorView, own: RegExp, mark: (index: number) => string): void {
  const remove = selectedLines(view).every((line) => own.test(line));
  mapLines(view, (text, index) => {
    const bare = text.replace(LIST_MARK, "$1");
    if (remove) return bare;
    const indent = /^\s*/.exec(bare)![0];
    return `${indent}${mark(index)}${bare.slice(indent.length)}`;
  });
}

/** Puts a block on its own lines, with a blank line before and after. */
function insertBlock(view: EditorView, block: string, selectFrom: number, selectTo: number): void {
  const { state } = view;
  const { from, to } = state.selection.main;
  const startLine = state.doc.lineAt(from);
  const endLine = state.doc.lineAt(to);
  const emptyLine = from === to && startLine.text.trim() === "";
  const at = emptyLine ? startLine.from : endLine.to;
  const before = emptyLine
    ? startLine.number > 1 && state.doc.line(startLine.number - 1).text.trim() !== ""
      ? "\n"
      : ""
    : "\n\n";
  const after =
    endLine.number < state.doc.lines && state.doc.line(endLine.number + 1).text.trim() === ""
      ? ""
      : "\n";
  const start = at + before.length;
  view.dispatch({
    changes: { from: at, to: emptyLine ? startLine.to : at, insert: before + block + after },
    selection: EditorSelection.range(start + selectFrom, start + selectTo),
    scrollIntoView: true,
  });
}

/** Block and line commands of the formatting bar (inline ones wrap the selection). */
export function runBlockCommand(view: EditorView, command: FormatCommand): void {
  switch (command) {
    case "heading": {
      // none -> # -> ## -> ### -> none
      const level = /^(#{1,6}) /.exec(selectedLines(view)[0])?.[1].length ?? 0;
      const next = level >= 3 ? "" : `${"#".repeat(level + 1)} `;
      mapLines(view, (text) => next + text.replace(/^#{1,6} /, ""));
      break;
    }
    case "bullet":
      toggleList(view, /^\s*[-*+] (?!\[[ xX]\] )/, () => "- ");
      break;
    case "number":
      toggleList(view, /^\s*\d+[.)] /, (index) => `${index + 1}. `);
      break;
    case "task":
      toggleList(view, /^\s*[-*+] \[[ xX]\] /, () => "- [ ] ");
      break;
    case "quote": {
      const remove = selectedLines(view).every((line) => /^\s*>/.test(line));
      mapLines(view, (text) => (remove ? text.replace(/^(\s*)> ?/, "$1") : `> ${text}`));
      break;
    }
    case "codeblock": {
      const { from, to } = view.state.selection.main;
      if (from === to) {
        insertBlock(view, "```\n\n```", 4, 4);
        break;
      }
      const start = view.state.doc.lineAt(from).from;
      const end = view.state.doc.lineAt(to).to;
      view.dispatch({
        changes: [
          { from: start, insert: "```\n" },
          { from: end, insert: "\n```" },
        ],
        selection: { anchor: start + 3 },
      });
      break;
    }
    case "table":
      insertBlock(view, "|  |  |\n| --- | --- |\n|  |  |", 2, 2);
      break;
    case "rule": {
      insertBlock(view, "---\n", 4, 4);
      break;
    }
  }
}
