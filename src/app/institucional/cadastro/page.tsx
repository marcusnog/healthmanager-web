import type { Metadata } from "next";
import { SubscriptionInviteRegistration } from "./subscription-invite-registration";

export const metadata: Metadata = {
  title: "Concluir cadastro | HealthManager",
  description: "Finalize o cadastro da clínica pelo seu convite de assinatura.",
  robots: { index: false, follow: false },
};

export default function SubscriptionRegistrationPage() {
  return <SubscriptionInviteRegistration />;
}
