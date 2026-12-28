import { create } from "zustand";

export const ASSISTANT_ENABLED_STORAGE_KEY = "caico:assistant-enabled";
export const ASSISTANT_DISMISSED_PRODUCTS_STORAGE_KEY =
  "caico:assistant-dismissed-products";

function readEnabledPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const stored = window.localStorage.getItem(ASSISTANT_ENABLED_STORAGE_KEY);
    return stored === null ? true : stored !== "false";
  } catch {
    return true;
  }
}

function readDismissedProducts(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(
      ASSISTANT_DISMISSED_PRODUCTS_STORAGE_KEY,
    );
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((code): code is string => typeof code === "string");
  } catch {
    return [];
  }
}

function persistValue(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // localStorage unavailable (private mode, for example): keep in memory only.
  }
}

interface AssistantState {
  enabled: boolean;
  chatOpen: boolean;
  dismissedProducts: string[];
  setEnabled: (enabled: boolean) => void;
  toggleEnabled: () => void;
  openChat: () => void;
  closeChat: () => void;
  toggleChat: () => void;
  dismissProduct: (productCode: string) => void;
  restoreDismissedProducts: () => void;
}

export const useAssistantStore = create<AssistantState>((set) => ({
  enabled: readEnabledPreference(),
  chatOpen: false,
  dismissedProducts: readDismissedProducts(),

  setEnabled: (enabled) => {
    persistValue(ASSISTANT_ENABLED_STORAGE_KEY, String(enabled));
    set((state) => ({
      enabled,
      chatOpen: enabled ? state.chatOpen : false,
    }));
  },

  toggleEnabled: () => {
    set((state) => {
      const enabled = !state.enabled;
      persistValue(ASSISTANT_ENABLED_STORAGE_KEY, String(enabled));
      return {
        enabled,
        chatOpen: enabled ? state.chatOpen : false,
      };
    });
  },

  openChat: () => set({ chatOpen: true }),
  closeChat: () => set({ chatOpen: false }),
  toggleChat: () => set((state) => ({ chatOpen: !state.chatOpen })),

  dismissProduct: (productCode) => {
    set((state) => {
      if (state.dismissedProducts.includes(productCode)) return state;
      const dismissedProducts = [...state.dismissedProducts, productCode];
      persistValue(
        ASSISTANT_DISMISSED_PRODUCTS_STORAGE_KEY,
        JSON.stringify(dismissedProducts),
      );
      return { dismissedProducts };
    });
  },

  restoreDismissedProducts: () => {
    persistValue(ASSISTANT_DISMISSED_PRODUCTS_STORAGE_KEY, "[]");
    set({ dismissedProducts: [] });
  },
}));
