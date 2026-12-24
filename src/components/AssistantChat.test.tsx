import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantChat } from "./AssistantChat";
import { sendAssistantMessage } from "../services/assistant";

vi.mock("../services/assistant", () => ({
  sendAssistantMessage: vi.fn(),
}));

const mockedSend = vi.mocked(sendAssistantMessage);

describe("AssistantChat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends a message to the backend and shows the reply", async () => {
    mockedSend.mockResolvedValue({
      reply: "Existem 3 conferências aprovadas.",
      model: "Estoque-AI",
      tools_used: ["consultar_banco_de_dados"],
    });

    render(<AssistantChat open onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Mensagem para o assistente"), {
      target: { value: "Quantas conferências foram aprovadas?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(
      screen.getByText("Quantas conferências foram aprovadas?", {
        selector: ".assistant-chat__message--user",
      }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText("Existem 3 conferências aprovadas."),
      ).toBeInTheDocument();
    });

    expect(mockedSend).toHaveBeenCalledWith(
      "Quantas conferências foram aprovadas?",
      [],
    );
    expect(
      screen.getByText("Estoque-AI · consultou banco de dados"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Mensagem para o assistente")).toHaveValue("");
  });

  it("keeps the typed message and shows the error when the request fails", async () => {
    mockedSend.mockRejectedValue(new Error("network error"));

    render(<AssistantChat open onClose={vi.fn()} />);

    const input = screen.getByLabelText("Mensagem para o assistente");
    fireEvent.change(input, { target: { value: "Pergunta de teste" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Não foi possível obter resposta do assistente. Tente novamente.",
      );
    });
    expect(input).toHaveValue("Pergunta de teste");
  });

  it("sends one of the suggested questions", async () => {
    mockedSend.mockResolvedValue({
      reply: "Resposta sugerida",
      model: "Estoque-AI",
      tools_used: [],
    });

    render(<AssistantChat open onClose={vi.fn()} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Como funciona o ranking?" }),
    );

    await waitFor(() => {
      expect(screen.getByText("Resposta sugerida")).toBeInTheDocument();
    });
    expect(mockedSend).toHaveBeenCalledWith("Como funciona o ranking?", []);
  });

  it("closes the chat from the header button", () => {
    const onClose = vi.fn();
    render(<AssistantChat open onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Fechar chat" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
