import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BoxAssistant } from "./BoxAssistant";
import { getTipProducts, type AssistantTip } from "../services/assistant";

const tip: AssistantTip = {
  id: "vencimentos_outra_filial",
  categoria: "vencimentos",
  prioridade: "media",
  titulo: "Vencimentos cadastrados em outra filial",
  mensagem: "1 produto tem vencimento em outra filial, mas não na sua.",
  dados: {
    produtos: [
      {
        produto: "Refrigerante Cola 2L",
        codigo: "12345",
        filiais: [1],
        proxima_validade: "2026-12-31",
      },
    ],
  },
};

function renderAssistant(
  overrides: Partial<Parameters<typeof BoxAssistant>[0]> = {},
) {
  const props: Parameters<typeof BoxAssistant>[0] = {
    tip: null,
    products: [],
    branchNames: { 1: "Matriz" },
    chatOpen: false,
    onAcknowledge: vi.fn(),
    onDismissProduct: vi.fn(),
    onOpenChat: vi.fn(),
    onCloseChat: vi.fn(),
    ...overrides,
  };

  return { ...render(<BoxAssistant {...props} />), props };
}

describe("BoxAssistant", () => {
  it("renders the mascot button even without a tip and opens the chat", () => {
    const { props } = renderAssistant();

    const mascotButton = screen.getByRole("button", {
      name: "Abrir chat do assistente",
    });
    expect(mascotButton.querySelector("svg")).toBeInTheDocument();

    fireEvent.click(mascotButton);
    expect(props.onOpenChat).toHaveBeenCalledTimes(1);
  });

  it("renders the backend tip and product details", () => {
    renderAssistant({ tip, products: getTipProducts(tip) });

    expect(
      screen.getByText("Vencimentos cadastrados em outra filial"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "1 produto tem vencimento em outra filial, mas não na sua.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("12345")).toBeInTheDocument();
    expect(screen.getByText("Refrigerante Cola 2L")).toBeInTheDocument();
    expect(
      screen.getByText(/Matriz · validade 31\/12\/2026/),
    ).toBeInTheDocument();
  });

  it("calls acknowledge, product dismiss and chat handlers", () => {
    const { props } = renderAssistant({ tip, products: getTipProducts(tip) });

    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));
    expect(props.onAcknowledge).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Dispensar avisos para Refrigerante Cola 2L",
      }),
    );
    expect(props.onDismissProduct).toHaveBeenCalledWith("12345");

    fireEvent.click(screen.getByRole("button", { name: "Perguntar à IA" }));
    expect(props.onOpenChat).toHaveBeenCalledTimes(1);
  });

  it("shows the chat panel and hides the tip bubble when chat is open", () => {
    renderAssistant({ tip, products: getTipProducts(tip), chatOpen: true });

    expect(
      screen.getByRole("region", { name: "Chat do assistente" }),
    ).toBeVisible();
    expect(
      screen.queryByText("Vencimentos cadastrados em outra filial"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Abrir chat do assistente" }),
    ).not.toBeInTheDocument();
  });
});
