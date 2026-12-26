import { create } from 'zustand';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastState {
  items: ToastItem[];
  push: (toast: Omit<ToastItem, 'id'>) => string;
  dismiss: (id: string) => void;
}

export const useToasts = create<ToastState>((set) => ({
  items: [],
  push: (toast) => {
    const id = Math.random().toString(36).slice(2);
    set((state) => ({ items: [...state.items.slice(-2), { ...toast, id }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
      }, toast.tone === 'error' ? 6000 : 4000);
    }
    return id;
  },
  dismiss: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));

export const toast = {
  success: (title: string, description?: string) => useToasts.getState().push({ tone: 'success', title, description }),
  error: (title: string, description?: string) => useToasts.getState().push({ tone: 'error', title, description }),
  info: (title: string, description?: string) => useToasts.getState().push({ tone: 'info', title, description }),
};
