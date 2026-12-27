/** In-app dialogs. One is shown at a time; further requests wait in line. */
export interface DialogButton {
  id: string;
  label: string;
  kind?: "primary" | "danger" | "plain";
}

export interface DialogRequest {
  title: string;
  message: string;
  detail?: string;
  tone?: "info" | "warning" | "error";
  buttons: DialogButton[];
  /** Answer for Esc and for a click outside the dialog. */
  cancelId: string;
}

interface PendingDialog extends DialogRequest {
  resolve: (id: string) => void;
}

let queue = $state.raw<PendingDialog[]>([]);

export const dialogs = {
  get current(): PendingDialog | undefined {
    return queue[0];
  },
};

export function showDialog(request: DialogRequest): Promise<string> {
  return new Promise((resolve) => {
    queue = [...queue, { ...request, resolve }];
  });
}

export function answerDialog(id: string): void {
  const [current, ...rest] = queue;
  if (!current) return;
  queue = rest;
  current.resolve(id);
}
