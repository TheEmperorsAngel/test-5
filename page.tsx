import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Centro de comando",
  description:
    "Visão de centro de comando costeiro: mapa, condições atuais, avisos oficiais e linha do tempo da previsão para Riviera de São Lourenço.",
};

export default function CommandCentre() {
  return <Dashboard variant="command" />;
}
