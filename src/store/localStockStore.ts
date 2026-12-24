import { create } from "zustand";

interface LocalStockStore {
  localId: number;
  localName: string;
  setLocalId: (id: number) => void;
  setLocalName: (name: string) => void;
  setLocalStock: (id: number, name: string) => void;
}

export const useLocalStock = create<LocalStockStore>((set) => ({
  localId: 0, // Initial value is replaced by the user token
  localName: "Default",
  setLocalId: (id) => set({ localId: id }),
  setLocalName: (name) => set({ localName: name }),
  setLocalStock: (id, name) => set({ localId: id, localName: name }),
}));
