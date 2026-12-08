"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Button } from "@/components/admin/ui/ui";
import { AlertIcon, CheckIcon, XIcon } from "@/components/admin/ui/icons";

// ------------------------------------------------------------------
// Toasts
// ------------------------------------------------------------------

type ToastTone = "success" | "error" | "info";
interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

type ToastInput = Omit<Toast, "id">;

const ToastContext = createContext<(toast: ToastInput) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

// ------------------------------------------------------------------
// Confirm
// ------------------------------------------------------------------

interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(async () => false);

export function useConfirm() {
  return useContext(ConfirmContext);
}

let toastId = 0;

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    (toast: ToastInput) => {
      const id = ++toastId;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      // Errors stay until dismissed; everything else clears itself.
      if (toast.tone !== "error") {
        timers.current.set(id, window.setTimeout(() => dismiss(id), toast.action ? 7000 : 4000));
      }
    },
    [dismiss],
  );

  // Confirm dialog state
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    setConfirmState(options);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmState && !dialog.open) dialog.showModal();
  }, [confirmState]);

  const settle = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    dialogRef.current?.close();
    setConfirmState(null);
  };

  return (
    <ToastContext.Provider value={push}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        <dialog
          ref={dialogRef}
          onCancel={(e) => {
            e.preventDefault();
            settle(false);
          }}
          aria-labelledby="confirm-title"
          className="admin-shell w-[calc(100%-2rem)] max-w-md rounded-xl border border-white/12 bg-[#141414] p-0 text-white shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-[2px]"
        >
          {confirmState && (
            <div className="p-5 sm:p-6">
              <h2 id="confirm-title" className="font-body text-lg font-semibold">
                {confirmState.title}
              </h2>
              {confirmState.description && (
                <div className="mt-2 font-body text-sm text-white/65">{confirmState.description}</div>
              )}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="secondary" onClick={() => settle(false)} autoFocus>
                  {confirmState.cancelLabel ?? "Cancel"}
                </Button>
                <Button variant={confirmState.tone === "danger" ? "danger" : "primary"} onClick={() => settle(true)}>
                  {confirmState.confirmLabel ?? "Confirm"}
                </Button>
              </div>
            </div>
          )}
        </dialog>

        <div
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:top-auto lg:items-end"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role={toast.tone === "error" ? "alert" : "status"}
              className="admin-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-white/12 bg-[#181818]/95 p-3.5 pr-2 font-body text-sm text-white shadow-xl shadow-black/40 backdrop-blur"
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                  toast.tone === "success"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : toast.tone === "error"
                      ? "bg-red-500/15 text-red-300"
                      : "bg-white/10 text-white/70"
                }`}
              >
                {toast.tone === "error" ? <AlertIcon className="h-3.5 w-3.5" /> : <CheckIcon className="h-3.5 w-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{toast.title}</p>
                {toast.description && <p className="mt-0.5 text-white/60">{toast.description}</p>}
              </div>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action!.onClick();
                    dismiss(toast.id);
                  }}
                  className="shrink-0 rounded px-2 py-1 font-medium text-white underline-offset-2 hover:underline"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="shrink-0 rounded p-1 text-white/45 hover:bg-white/10 hover:text-white"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

/** fetch() that turns non-2xx responses and network failures into readable errors. */
export async function requestJson<T = unknown>(input: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch {
    throw new RequestError("Couldn't reach the server. Check your connection and try again.", 0);
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: unknown }) | null;
  if (res.status === 401) throw new RequestError("Your session has expired. Sign in again to continue.", 401);
  if (!res.ok) {
    const error = json?.error;
    if (typeof error === "string") throw new RequestError(error, res.status);
    // zod's flatten(): { formErrors: string[], fieldErrors: Record<string, string[]> }
    if (error && typeof error === "object" && "fieldErrors" in error) {
      const { formErrors = [], fieldErrors = {} } = error as { formErrors?: string[]; fieldErrors?: Record<string, string[]> };
      const fields = Object.keys(fieldErrors);
      const message =
        formErrors[0] ??
        (fields.length > 0 ? `Check ${fields.length === 1 ? "this field" : "these fields"}: ${fields.join(", ")}.` : "Please check the form and try again.");
      throw new RequestError(message, res.status, fieldErrors);
    }
    throw new RequestError(`Something went wrong (${res.status}). Please try again.`, res.status);
  }
  return json as T;
}
