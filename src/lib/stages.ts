export type ConversationStage =
  | "NUEVO"
  | "COTIZANDO"
  | "PEDIDO_CONFIRMADO"
  | "PAGADO"
  | "ENVIADO"
  | "ENTREGADO"
  | "PERDIDO";

export interface StageInfo {
  value: ConversationStage;
  label: string;
  badgeClass: string;
}

export const STAGES: StageInfo[] = [
  { value: "NUEVO", label: "Nuevo", badgeClass: "bg-blue-100 text-blue-700" },
  { value: "COTIZANDO", label: "Cotizando", badgeClass: "bg-purple-100 text-purple-700" },
  { value: "PEDIDO_CONFIRMADO", label: "Pedido confirmado", badgeClass: "bg-amber-100 text-amber-700" },
  { value: "PAGADO", label: "Pagado", badgeClass: "bg-emerald-100 text-emerald-700" },
  { value: "ENVIADO", label: "Enviado", badgeClass: "bg-teal-100 text-teal-700" },
  { value: "ENTREGADO", label: "Entregado", badgeClass: "bg-gray-200 text-gray-700" },
  { value: "PERDIDO", label: "Perdido", badgeClass: "bg-red-100 text-red-700" },
];

export function stageInfo(stage: ConversationStage): StageInfo {
  return STAGES.find((s) => s.value === stage) ?? STAGES[0];
}
