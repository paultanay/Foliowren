import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "./toast";

type Notification = {
  title: string;
  description?: string;
  variant?: "default" | "destructive";
};

const ToastContext = createContext<{ toast: (notice: Notification) => void } | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast requires a Toaster");
  return context;
}

export function Toaster({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<(Notification & { id: number }) | null>(null);
  const context = useMemo(() => ({
    toast(message: Notification) {
      setNotice(previous => ({ ...message, id: (previous?.id ?? 0) + 1 }));
    },
  }), []);

  return (
    <ToastContext.Provider value={context}>
      {children}
      <ToastProvider>
        {notice && (
          <Toast key={notice.id} variant={notice.variant} onOpenChange={open => {
            if (!open) setNotice(current => current === notice ? null : current);
          }}>
            <div className="grid min-w-0 gap-1 [overflow-wrap:anywhere]">
              <ToastTitle>{notice.title}</ToastTitle>
              {notice.description && <ToastDescription>{notice.description}</ToastDescription>}
            </div>
            <ToastClose />
          </Toast>
        )}
        <ToastViewport />
      </ToastProvider>
    </ToastContext.Provider>
  );
}
