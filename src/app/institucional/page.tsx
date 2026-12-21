import type { Metadata } from "next";
import { InstitutionalPage } from "./institutional-page";

export const metadata: Metadata = {
  title: "HealthManager | Gestão para clínicas",
  description: "Organize sua agenda, pacientes, atendimento e financeiro em um só lugar. Conheça os planos do HealthManager.",
};

export default function Page() {
  return <InstitutionalPage/>;
}
