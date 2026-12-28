import api from "../api";

export type AssistantTipCategory =
  | "vencimentos"
  | "rank"
  | "atividade"
  | "aprovacoes"
  | "meta";

export type AssistantTipPriority = "alta" | "media" | "baixa" | "info";

export interface AssistantTipProduct {
  produto: string;
  codigo: string;
  filiais: number[];
  proxima_validade: string;
}

export interface AssistantTip {
  id: string;
  categoria: AssistantTipCategory;
  prioridade: AssistantTipPriority;
  titulo: string;
  mensagem: string;
  dados: Record<string, unknown>;
}

export interface AssistantTipsResponse {
  gerado_em: string;
  filial: number | null;
  administrador: boolean;
  dicas: AssistantTip[];
}

export interface AssistantChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantChatResponse {
  reply: string;
  model: string;
  tools_used: string[];
}

/** Fetches contextual tips calculated by the backend for the logged-in user. */
export async function fetchAssistantTips(): Promise<AssistantTipsResponse> {
  const { data } = await api.get<AssistantTipsResponse>("/assistant/tips");
  return {
    gerado_em: data?.gerado_em ?? "",
    filial: data?.filial ?? null,
    administrador: Boolean(data?.administrador),
    dicas: Array.isArray(data?.dicas) ? data.dicas : [],
  };
}

/** Sends a chat message to the backend AI assistant. */
export async function sendAssistantMessage(
  message: string,
  history: AssistantChatMessage[],
): Promise<AssistantChatResponse> {
  const { data } = await api.post<AssistantChatResponse>("/assistant/chat", {
    message,
    history,
  });
  return {
    reply: data?.reply ?? "",
    model: data?.model ?? "",
    tools_used: Array.isArray(data?.tools_used) ? data.tools_used : [],
  };
}

function isTipProduct(value: unknown): value is AssistantTipProduct {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.produto === "string" &&
    typeof candidate.codigo === "string" &&
    Array.isArray(candidate.filiais) &&
    typeof candidate.proxima_validade === "string"
  );
}

/** Extracts the product list attached to a tip, when present and valid. */
export function getTipProducts(tip: AssistantTip): AssistantTipProduct[] {
  const products = tip.dados?.produtos;
  if (!Array.isArray(products)) return [];
  return products.filter(isTipProduct);
}
