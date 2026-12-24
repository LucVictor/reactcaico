import { useCallback, useState } from "react";
import { isAxiosError } from "axios";
import {
  sendAssistantMessage,
  type AssistantChatMessage,
} from "../services/assistant";

const MAX_HISTORY_MESSAGES = 20;

function getChatErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (!error.response) {
      return "Não foi possível conectar ao servidor. Tente novamente.";
    }
  }
  return "Não foi possível obter resposta do assistente. Tente novamente.";
}

interface AssistantChatState {
  messages: AssistantChatMessage[];
  loading: boolean;
  error: string | null;
  lastModel: string;
  lastTools: string[];
  sendMessage: (message: string) => Promise<boolean>;
  clearChat: () => void;
}

export function useAssistantChat(): AssistantChatState {
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastModel, setLastModel] = useState("");
  const [lastTools, setLastTools] = useState<string[]>([]);

  const sendMessage = useCallback(
    async (rawMessage: string): Promise<boolean> => {
      const message = rawMessage.trim();
      if (!message || loading) return false;

      const history = messages.slice(-MAX_HISTORY_MESSAGES);
      setMessages([...messages, { role: "user", content: message }]);
      setLoading(true);
      setError(null);

      try {
        const response = await sendAssistantMessage(message, history);
        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            content:
              response.reply ||
              "Não consegui gerar uma resposta para essa pergunta.",
          },
        ]);
        setLastModel(response.model);
        setLastTools(response.tools_used);
        return true;
      } catch (requestError) {
        setMessages(messages);
        setError(getChatErrorMessage(requestError));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [loading, messages],
  );

  const clearChat = useCallback(() => {
    setMessages([]);
    setError(null);
    setLastModel("");
    setLastTools([]);
  }, []);

  return {
    messages,
    loading,
    error,
    lastModel,
    lastTools,
    sendMessage,
    clearChat,
  };
}
