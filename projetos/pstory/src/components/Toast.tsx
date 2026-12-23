import { createContext, ReactNode, useContext, useMemo, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

type ToastKind = 'success' | 'error';
interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
}
interface ToastContextValue {
  success(text: string): void;
  error(text: string): void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);

  const push = (kind: ToastKind, text: string) => {
    const id = Date.now() + Math.random();
    setMessages((current) => [...current, { id, kind, text }]);
    window.setTimeout(() => setMessages((current) => current.filter((message) => message.id !== id)), 4500);
  };

  const value = useMemo(() => ({
    success: (text: string) => push('success', text),
    error: (text: string) => push('error', text)
  }), []);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} className={'toast toast-' + message.kind}>
            {message.kind === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            <span>{message.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast precisa estar dentro de ToastProvider.');
  return value;
}
