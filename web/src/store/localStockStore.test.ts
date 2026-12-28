import { beforeEach, describe, expect, it } from "vitest";
import { useLocalStock } from "./localStockStore";

describe("useLocalStock", () => {
  beforeEach(() => {
    useLocalStock.setState({
      localId: 0,
      localName: "Default",
    });
  });

  it("sets localId and localName independently", () => {
    useLocalStock.getState().setLocalId(7);
    expect(useLocalStock.getState().localId).toBe(7);

    useLocalStock.getState().setLocalName("Filial Centro");
    expect(useLocalStock.getState().localName).toBe("Filial Centro");
  });

  it("updates both values together with setLocalStock", () => {
    useLocalStock.getState().setLocalStock(3, "Filial Norte");

    expect(useLocalStock.getState().localId).toBe(3);
    expect(useLocalStock.getState().localName).toBe("Filial Norte");
  });
});
