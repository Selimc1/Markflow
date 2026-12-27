import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

const HALF_PERIOD = 600;

/**
 * Blinks the cursor with a timer. CodeMirror's own CSS animation makes the
 * WebView draw every frame while the window is visible (about 7% of a CPU core
 * when idle); this repaints less than twice a second and stops without focus.
 */
export const lightCursorBlink = ViewPlugin.fromClass(
  class {
    timer: ReturnType<typeof setInterval> | undefined;

    constructor(readonly view: EditorView) {
      this.restart();
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.selectionSet || update.focusChanged) this.restart();
    }

    restart() {
      clearInterval(this.timer);
      this.timer = undefined;
      this.show(true);
      if (!this.view.hasFocus) return;
      let visible = true;
      this.timer = setInterval(() => {
        visible = !visible;
        this.show(visible);
      }, HALF_PERIOD);
    }

    show(visible: boolean) {
      const layer = this.view.scrollDOM.querySelector<HTMLElement>(".cm-cursorLayer");
      if (layer) layer.style.visibility = visible ? "" : "hidden";
    }

    destroy() {
      clearInterval(this.timer);
    }
  }
);
