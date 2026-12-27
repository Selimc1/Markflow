/** Texts shown inside the editor and the preview, set when the language changes. */
export const editorStrings = {
  editImage: "",
  editTable: "",
  editHtml: "",
  editDiagram: "",
  editMath: "",
  linkHint: "",
  rendering: "",
  mermaidError: "",
  copy: "",
  copied: "",
};

export type EditorStrings = typeof editorStrings;

export function setEditorStrings(next: EditorStrings): void {
  Object.assign(editorStrings, next);
}
