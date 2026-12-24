import type { AssistantTip, AssistantTipProduct } from "../services/assistant";
import { AssistantChat } from "./AssistantChat";
import { BoxMascot } from "./BoxMascot";
import "./BoxAssistant.css";

interface BoxAssistantProps {
  tip: AssistantTip | null;
  products?: AssistantTipProduct[];
  branchNames?: Record<number, string>;
  tipPosition?: { current: number; total: number };
  chatOpen: boolean;
  onAcknowledge: () => void;
  onDismissProduct: (productCode: string) => void;
  onOpenChat: () => void;
  onCloseChat: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  vencimentos: "Vencimentos",
  rank: "Ranking",
  atividade: "Atividade",
  aprovacoes: "Aprovações",
  meta: "Meta semanal",
};

const PRIORITY_LABELS: Record<string, string> = {
  alta: "alta",
  media: "média",
  baixa: "baixa",
  info: "informativa",
};

function formatDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatBranches(
  branchIds: number[],
  branchNames: Record<number, string>,
): string {
  if (branchIds.length === 0) return "outra filial";
  return branchIds
    .map((branchId) => branchNames[branchId] ?? `Filial ${branchId}`)
    .join(", ");
}

export function BoxAssistant({
  tip,
  products = [],
  branchNames = {},
  tipPosition,
  chatOpen,
  onAcknowledge,
  onDismissProduct,
  onOpenChat,
  onCloseChat,
}: BoxAssistantProps) {
  return (
    <aside
      className="box-assistant"
      aria-label="Assistente de estoque"
      data-chat-open={chatOpen}
    >
      {!chatOpen && (
        <div className="box-assistant__tip-area">
          {tip && (
            <div
              className="box-assistant__bubble"
              role="status"
              aria-live="polite"
            >
              <div className="box-assistant__bubble-head">
                <p className="box-assistant__eyebrow">
                  Assistente de estoque ·{" "}
                  {CATEGORY_LABELS[tip.categoria] ?? tip.categoria} ·{" "}
                  {PRIORITY_LABELS[tip.prioridade] ?? tip.prioridade}
                </p>
                {tipPosition && tipPosition.total > 1 && (
                  <span className="box-assistant__counter">
                    {tipPosition.current} de {tipPosition.total}
                  </span>
                )}
              </div>

              <p className="box-assistant__title">{tip.titulo}</p>
              <p className="box-assistant__message">{tip.mensagem}</p>

              {products.length > 0 && (
                <ul className="box-assistant__products">
                  {products.map((product) => (
                    <li key={product.codigo} className="box-assistant__product">
                      <div className="box-assistant__product-info">
                        <span className="box-assistant__badge">
                          {product.codigo}
                        </span>
                        <span className="box-assistant__product-name">
                          {product.produto}
                        </span>
                      </div>
                      <p className="box-assistant__product-meta">
                        {formatBranches(product.filiais, branchNames)} ·
                        validade {formatDate(product.proxima_validade)}
                      </p>
                      <button
                        type="button"
                        className="box-assistant__dismiss-product"
                        aria-label={`Dispensar avisos para ${product.produto}`}
                        onClick={() => onDismissProduct(product.codigo)}
                      >
                        Dispensar para este produto
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="box-assistant__actions">
                <button
                  type="button"
                  className="box-assistant__button box-assistant__button--primary"
                  onClick={onAcknowledge}
                >
                  Entendi
                </button>
                <button
                  type="button"
                  className="box-assistant__button"
                  onClick={onOpenChat}
                >
                  Perguntar à IA
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            className="box-assistant__mascot-button"
            aria-label="Abrir chat do assistente"
            title="Abrir chat do assistente"
            onClick={onOpenChat}
          >
            <BoxMascot />
          </button>
        </div>
      )}

      <AssistantChat open={chatOpen} onClose={onCloseChat} />
    </aside>
  );
}
