import { beforeEach, describe, expect, it } from "vitest";
import {
  ASSISTANT_DISMISSED_PRODUCTS_STORAGE_KEY,
  ASSISTANT_ENABLED_STORAGE_KEY,
  useAssistantStore,
} from "./assistantStore";

describe("assistantStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useAssistantStore.setState({
      enabled: true,
      chatOpen: false,
      dismissedProducts: [],
    });
  });

  it("starts enabled and toggles the assistant while persisting the choice", () => {
    const store = useAssistantStore.getState();
    expect(store.enabled).toBe(true);

    store.toggleEnabled();
    expect(useAssistantStore.getState().enabled).toBe(false);
    expect(localStorage.getItem(ASSISTANT_ENABLED_STORAGE_KEY)).toBe("false");

    useAssistantStore.getState().toggleEnabled();
    expect(useAssistantStore.getState().enabled).toBe(true);
    expect(localStorage.getItem(ASSISTANT_ENABLED_STORAGE_KEY)).toBe("true");
  });

  it("closes the chat when the assistant is disabled", () => {
    useAssistantStore.getState().openChat();
    expect(useAssistantStore.getState().chatOpen).toBe(true);

    useAssistantStore.getState().setEnabled(false);
    expect(useAssistantStore.getState().enabled).toBe(false);
    expect(useAssistantStore.getState().chatOpen).toBe(false);
  });

  it("persists dismissed products without duplicates", () => {
    const store = useAssistantStore.getState();
    store.dismissProduct("12345");
    store.dismissProduct("12345");
    store.dismissProduct("67890");

    expect(useAssistantStore.getState().dismissedProducts).toEqual([
      "12345",
      "67890",
    ]);
    expect(
      JSON.parse(
        localStorage.getItem(ASSISTANT_DISMISSED_PRODUCTS_STORAGE_KEY) ?? "[]",
      ),
    ).toEqual(["12345", "67890"]);
  });

  it("restores all dismissed products", () => {
    useAssistantStore.getState().dismissProduct("12345");
    useAssistantStore.getState().restoreDismissedProducts();

    expect(useAssistantStore.getState().dismissedProducts).toEqual([]);
    expect(localStorage.getItem(ASSISTANT_DISMISSED_PRODUCTS_STORAGE_KEY)).toBe(
      "[]",
    );
  });
});
