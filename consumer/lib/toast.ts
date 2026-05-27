type ToastType = "error" | "success" | "info";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

type Listener = (toast: Toast) => void;

let listeners: Listener[] = [];
let toastId = 0;

export function showToast(message: string, type: ToastType = "error") {
  const toast: Toast = {
    id: `toast-${++toastId}`,
    message,
    type,
  };
  listeners.forEach((fn) => fn(toast));
}

export function subscribe(fn: Listener) {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}
