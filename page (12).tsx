import type { Metadata } from "next";
import { SourcesCatalogue } from "@/components/sources-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fontes de dados",
  description:
    "De onde vem cada número exibido no Riviera Coast Watch: Open-Meteo, Marinha do Brasil/CHM, INMET, Defesa Civil, Prefeitura de Bertioga, CPTEC/INPE e RainViewer.",
};

export default function SourcesPage() {
  return <SourcesCatalogue />;
}
