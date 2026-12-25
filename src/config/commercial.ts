/**
 * Dados comerciais públicos da página institucional.
 *
 * `whatsappNumber` usa o formato internacional, só com dígitos (ex.: 5511900000000).
 * Se ficar vazio, nenhum botão de contato aparece na página.
 */
export const commercial = {
  siteUrl: "https://healthmanager-app.com",
  whatsappNumber: "5585985133740",
};

export const contactMessages = {
  general: "Olá! Conheci o HealthManager e gostaria de falar com um especialista.",
  demo: "Olá! Testei a demonstração do HealthManager e gostaria de tirar algumas dúvidas.",
  plan: (planName: string, cycle: string) =>
    `Olá! Conheci o HealthManager e gostaria de saber mais sobre o plano ${planName} (${cycle}) para minha clínica.`,
};

export function whatsappLink(message: string): string | null {
  if (!/^\d{12,13}$/.test(commercial.whatsappNumber)) return null;
  return `https://wa.me/${commercial.whatsappNumber}?text=${encodeURIComponent(message)}`;
}
