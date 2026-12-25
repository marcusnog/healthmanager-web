// Condição do teste gratuito com cartão. O número de dias vem sempre da API.
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const longDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });

export const amountLabel = (cents: number) => money.format(cents / 100);

export const normalizeTrialDays = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 30 ? value : 0;

export const daysLabel = (days: number) => days === 1 ? "1 dia" : `${days} dias`;

/** Data estimada da primeira cobrança; a Stripe define a final. Use só no cliente. */
export const firstChargeDate = (days: number, from: number) => longDate.format(from + days * 86_400_000);
