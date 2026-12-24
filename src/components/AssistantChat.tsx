import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Send, Trash2, X } from "lucide-react";
import { useAssistantChat } from "../hooks/useAssistantChat";
import { BoxMascot } from "./BoxMascot";

interface AssistantChatProps {
  open: boolean;
  onClose: () => void;
}

const SUGGESTIONS = [
  "Quais produtos vencem em breve?",
  "Como funciona o ranking?",
  "Quais aprovações estão pendentes?",
];

const TOOL_LABELS: Record<string, string> = {
  consultar_documentacao: "documentação",
  consultar_banco_de_dados: "banco de dados",
};

function formatTools(tools: string[]): string {
  return tools
    .map((tool) => TOOL_LABELS[tool] ?? tool.replace(/_/g, " "))
    .join(", ");
}

export function AssistantChat({ open, onClose }: AssistantChatProps) {
  const {
    messages,
    loading,
    error,
    lastModel,
    lastTools,
    sendMessage,
    clearChat,
  } = useAssistantChat();
  const [input, setInput] = useState("");
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const container = messagesRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages, loading, error]);

  const submitMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const sent = await sendMessage(trimmed);
    if (sent) setInput("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitMessage(input);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const hasConversation = messages.length > 0;

  return (
    <section
      className={`assistant-chat ${open ? "" : "assistant-chat--hidden"}`}
      aria-label="Chat do assistente"
      aria-hidden={!open}
    >
      <header className="assistant-chat__header">
        <div className="assistant-chat__avatar" aria-hidden="true">
          <BoxMascot />
        </div>
        <div className="assistant-chat__heading">
          <p className="assistant-chat__title">Assistente de estoque</p>
          <p className="assistant-chat__subtitle">
            IA do sistema · respostas com dados reais
          </p>
        </div>
        <div className="assistant-chat__header-actions">
          <button
            type="button"
            className="assistant-chat__icon-button"
            aria-label="Limpar conversa"
            title="Limpar conversa"
            onClick={clearChat}
            disabled={!hasConversation || loading}
          >
            <Trash2 size={16} />
          </button>
          <button
            type="button"
            className="assistant-chat__icon-button"
            aria-label="Fechar chat"
            title="Fechar chat"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <div className="assistant-chat__messages" ref={messagesRef}>
        {!hasConversation && (
          <div className="assistant-chat__welcome">
            <p className="assistant-chat__welcome-title">
              Oi! Eu sou a caixa assistente do estoque.
            </p>
            <p className="assistant-chat__welcome-text">
              Posso tirar dúvidas sobre o sistema, consultar a documentação e
              verificar dados da sua filial.
            </p>
            <div className="assistant-chat__suggestions">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="assistant-chat__suggestion"
                  disabled={loading}
                  onClick={() => void submitMessage(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={`assistant-chat__message assistant-chat__message--${message.role}`}
          >
            {message.content}
          </div>
        ))}

        {loading && (
          <div
            className="assistant-chat__message assistant-chat__message--assistant assistant-chat__typing"
            role="status"
          >
            Pensando
            <span className="assistant-chat__dots" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </div>
        )}

        {error && (
          <div className="assistant-chat__error" role="alert">
            {error}
          </div>
        )}

        {lastModel && lastTools.length > 0 && !loading && (
          <p className="assistant-chat__meta">
            {lastModel} · consultou {formatTools(lastTools)}
          </p>
        )}
      </div>

      <form className="assistant-chat__form" onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          className="assistant-chat__input"
          aria-label="Mensagem para o assistente"
          placeholder="Pergunte sobre o sistema..."
          rows={2}
          maxLength={4000}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading}
        />
        <button
          type="submit"
          className="assistant-chat__send"
          aria-label="Enviar mensagem"
          disabled={loading || !input.trim()}
        >
          <Send size={16} />
          <span>Enviar</span>
        </button>
      </form>
      <p className="assistant-chat__hint">
        Enter envia · Shift+Enter quebra linha
      </p>
    </section>
  );
}
