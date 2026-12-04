import { useCallback, useRef, useState } from "react";
import {
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "flowbite-react";

// ---------------------------------------------------------------
// Tipos (espelham o payload do backend — README_HIGH_VALUE_ALERT.md)
// ---------------------------------------------------------------

export type HighValueContext = "damaged" | "conference" | "task_item";

export type HighValueRule =
  | "TOTAL_ALTO"
  | "QUANTIDADE_MUITO_ACIMA_DO_SISTEMA"
  | "DIVERGENCIA_ALTA";

export interface HighValueAlert {
  code: "HIGH_VALUE_ALERT";
  context: HighValueContext;
  message: string;
  rules: HighValueRule[];
  quantity: number;
  unit_cost: number;
  total: number;
  total_formatted: string;
  unit_cost_formatted: string;
  limit_total: number;
  quantity_factor: number;
  difference_limit: number | null;
  reference_quantity: number | null;
  suggested_quantity: number | null;
  confirm_field: "confirm_high_value";
}

export interface DecimalSeparatorError {
  code: "INVALID_DECIMAL_SEPARATOR" | "INVALID_QUANTITY";
  message: string;
  field: string;
  received?: string;
}

export type ValueGuardError = HighValueAlert | DecimalSeparatorError;

const CONTEXT_TITLES: Record<HighValueContext, string> = {
  damaged: "Confirmar avaria com valor alto?",
  conference: "Confirmar conferência com divergência alta?",
  task_item: "Confirmar item com divergência alta?",
};

const CONTEXT_LABELS: Record<HighValueContext, string> = {
  damaged: "Avaria",
  conference: "Conferência",
  task_item: "Item da task",
};



// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

export function isValueGuardError(detail: unknown): detail is ValueGuardError {
  return (
    typeof detail === "object" &&
    detail !== null &&
    !Array.isArray(detail) &&
    "code" in detail &&
    typeof (detail as { code: unknown }).code === "string"
  );
}

/** Lê o payload de validação (alerta de valor alto / separador decimal) de um erro do axios. */
export function getValueGuardError(err: unknown): ValueGuardError | null {
  if (typeof err !== "object" || err === null) return null;
  const detail = (
    err as { response?: { data?: { detail?: unknown } }; detail?: unknown }
  ).response?.data?.detail;
  const fallback = (err as { detail?: unknown }).detail;
  return isValueGuardError(detail)
    ? detail
    : isValueGuardError(fallback)
      ? fallback
      : null;
}

export function isHighValueAlert(payload: unknown): payload is HighValueAlert {
  return isValueGuardError(payload) && payload.code === "HIGH_VALUE_ALERT";
}

/** Mensagem amigável para os erros de validação que não abrem o modal. */
export function describeValueGuardError(payload: ValueGuardError): string {
  switch (payload.code) {
    case "INVALID_DECIMAL_SEPARATOR":
      return "Use vírgula como separador decimal (ex.: 12,5). Não use ponto.";
    case "INVALID_QUANTITY":
      return "Informe uma quantidade numérica válida.";
    default:
      return payload.message;
  }
}

export function formatarQuantidade(value: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(
    value,
  );
}

// ---------------------------------------------------------------
// Modal
// ---------------------------------------------------------------

export interface HighValueDecision {
  /** true = reenviar com confirm_high_value. */
  confirmed: boolean;
  /** Quantidade sugerida escolhida pelo operador (não confirma o cadastro). */
  suggestedQuantity?: number;
}

interface HighValueModalProps {
  alert: HighValueAlert;
  productName?: string;
  onDecision: (decision: HighValueDecision) => void;
  onClose: () => void;
}

function HighValueModal({
  alert,
  productName,
  onDecision,
  onClose,
}: HighValueModalProps) {
  const context = alert.context ?? "damaged";
  const acimaDoLimite = alert.rules?.includes("TOTAL_ALTO");
  const quantidadeAcimaDoSistema = alert.rules?.includes(
    "QUANTIDADE_MUITO_ACIMA_DO_SISTEMA",
  );
  const divergenciaAlta = alert.rules?.includes("DIVERGENCIA_ALTA");

  return (
    <Modal show onClose={onClose} size="md">
      <ModalHeader>{CONTEXT_TITLES[context] ?? "Confirmar valor alto?"}</ModalHeader>
      <ModalBody>
        <div className="flex flex-col gap-3 text-sm text-gray-800 dark:text-gray-100">
          {productName && (
            <p className="font-semibold break-words">{productName}</p>
          )}

          <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
            <dt className="text-gray-600 dark:text-gray-300">Módulo</dt>
            <dd className="text-right font-medium">
              {CONTEXT_LABELS[context] ?? context}
            </dd>

            <dt className="text-gray-600 dark:text-gray-300">Quantidade</dt>
            <dd className="text-right font-medium">
              {formatarQuantidade(alert.quantity)}
            </dd>

            <dt className="text-gray-600 dark:text-gray-300">
              Custo unitário
            </dt>
            <dd className="text-right font-medium">
              {alert.unit_cost_formatted}
            </dd>

            <dt className="text-gray-600 dark:text-gray-300">Custo total</dt>
            <dd className="text-right text-lg font-bold text-red-600 dark:text-red-400">
              {alert.total_formatted}
            </dd>

            {alert.reference_quantity !== null &&
              alert.reference_quantity !== undefined && (
                <>
                  <dt className="text-gray-600 dark:text-gray-300">
                    Quantidade do sistema
                  </dt>
                  <dd className="text-right font-medium">
                    {formatarQuantidade(alert.reference_quantity)}
                  </dd>
                </>
              )}
          </dl>

          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/60 dark:bg-amber-900/30 dark:text-amber-100">
            <p className="font-semibold">
              {acimaDoLimite
                ? `Acima do limite de ${formatarMoeda(alert.limit_total)} permitido.`
                : quantidadeAcimaDoSistema
                  ? "Quantidade muito maior que a do sistema."
                  : divergenciaAlta
                    ? `Divergência acima do limite de ${alert.difference_limit ?? 100} unidades.`
                    : "Confira os dados deste cadastro."}
            </p>
            {quantidadeAcimaDoSistema && alert.reference_quantity !== null && (
              <p className="mt-1">
                A quantidade informada é mais de {alert.quantity_factor}× a do
                sistema.
              </p>
            )}
            <p className="mt-1 text-xs">
              Confira se a quantidade está correta (use vírgula para decimais).
            </p>
          </div>

          {alert.message && (
            <p className="text-xs text-gray-600 dark:text-gray-300">
              {alert.message}
            </p>
          )}
        </div>
      </ModalBody>
      <ModalFooter className="flex-wrap">
        <Button
          color="light"
          className="btn-outline-contrast whitespace-nowrap"
          onClick={() => onDecision({ confirmed: false })}
        >
          Corrigir quantidade
        </Button>
        {alert.suggested_quantity !== null &&
          alert.suggested_quantity !== undefined && (
            <Button
              color="light"
              className="btn-outline-contrast whitespace-nowrap"
              onClick={() =>
                onDecision({
                  confirmed: false,
                  suggestedQuantity: alert.suggested_quantity ?? undefined,
                })
              }
            >
              Trocar {formatarQuantidade(alert.quantity)} por{" "}
              {formatarQuantidade(alert.suggested_quantity)}
            </Button>
          )}
        <Button
          color="failure"
          className="btn-reject whitespace-nowrap"
          onClick={() => onDecision({ confirmed: true })}
        >
          Confirmar mesmo assim
        </Button>
      </ModalFooter>
    </Modal>
  );
}

function formatarMoeda(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

// ---------------------------------------------------------------
// Hook: abre o modal e resolve uma Promise com a decisão do operador
// ---------------------------------------------------------------

export function useHighValueConfirmation() {
  const [state, setState] = useState<{
    alert: HighValueAlert;
    productName?: string;
  } | null>(null);
  const resolver = useRef<((decision: HighValueDecision) => void) | null>(null);

  const request = useCallback(
    (alert: HighValueAlert, productName?: string) =>
      new Promise<HighValueDecision>((resolve) => {
        resolver.current = resolve;
        setState({ alert, productName });
      }),
    [],
  );

  const decide = useCallback((decision: HighValueDecision) => {
    const resolve = resolver.current;
    resolver.current = null;
    setState(null);
    resolve?.(decision);
  }, []);

  const modal = state ? (
    <HighValueModal
      alert={state.alert}
      productName={state.productName}
      onDecision={decide}
      onClose={() => decide({ confirmed: false })}
    />
  ) : null;

  return { request, modal };
}
