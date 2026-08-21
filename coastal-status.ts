import type { CoastalStatus, Indicator, OfficialAlert } from "../types";

const ORDER: Record<CoastalStatus["level"], number> = {
  normal: 0,
  attention: 1,
  elevated: 2,
  severe: 3,
};

const LABELS: Record<CoastalStatus["level"], { pt: string; en: string }> = {
  normal: { pt: "Normal", en: "Normal" },
  attention: { pt: "Atenção", en: "Attention" },
  elevated: { pt: "Risco elevado", en: "Elevated risk" },
  severe: { pt: "Condições severas", en: "Severe conditions" },
};

function fromAlert(alert: OfficialAlert): CoastalStatus["level"] {
  if (alert.severity === "extreme") return "severe";
  if (alert.severity === "severe") return alert.tier <= 2 ? "severe" : "elevated";
  if (alert.severity === "moderate") return "attention";
  return "attention";
}

/**
 * Alert hierarchy:
 * 1 emergency, 2 Marinha, 3 INMET, 4 Defesa Civil, 5 multi-model,
 * 6 single model, 7 app indicators. A calculated "safe" value can never
 * lower a status set by an official warning.
 */
export function coastalStatus(
  alerts: OfficialAlert[],
  storm: Indicator,
  marine: Indicator,
  /** True when at least one of the weather / marine providers answered. */
  dataAvailable = true,
): CoastalStatus {
  const local = alerts.filter((alert) => alert.appliesLocally);
  const overrides: string[] = [];

  if (!dataAvailable && local.length === 0) {
    return {
      level: "normal",
      dataAvailable: false,
      label: { pt: "Status indisponível", en: "Status unavailable" },
      reason: {
        pt: "Nenhuma fonte de tempo, mar ou aviso oficial respondeu. O status da costa não foi calculado — consulte a Marinha do Brasil e a Defesa Civil antes de qualquer decisão.",
        en: "No weather, marine or official-warning source responded. Coastal status was not computed — check the Brazilian Navy and Defesa Civil before making any decision.",
      },
      drivenBy: "calculated",
      overrides: [],
    };
  }

  let level: CoastalStatus["level"] = "normal";
  let reason = {
    pt: "Nenhum aviso oficial em vigor para Bertioga e indicadores dentro da normalidade.",
    en: "No official warning in force for Bertioga and indicators within normal range.",
  };
  let drivenBy: CoastalStatus["drivenBy"] = "calculated";

  const sorted = [...local].sort((a, b) => a.tier - b.tier || ORDER[fromAlert(b)] - ORDER[fromAlert(a)]);
  const leading = sorted[0];
  if (leading) {
    level = fromAlert(leading);
    reason = {
      pt: `${leading.authorityLabel}: ${leading.title}`,
      en: `${leading.authorityLabel}: ${leading.title}`,
    };
    drivenBy = "official-alert";
    overrides.push(...sorted.map((alert) => `${alert.authorityLabel} — ${alert.title}`));
  }

  const modelLevel: CoastalStatus["level"] =
    (storm.score ?? 0) >= 70 || marine.level.pt === "Muito agitado"
      ? "elevated"
      : (storm.score ?? 0) >= 45 || marine.level.pt === "Agitado"
        ? "attention"
        : "normal";

  if (ORDER[modelLevel] > ORDER[level]) {
    level = modelLevel;
    drivenBy = "model";
    reason = {
      pt: `Indicadores derivados de modelo: risco de tempestade ${storm.level.pt.toLowerCase()}, mar ${marine.level.pt.toLowerCase()}.`,
      en: `Model-derived indicators: storm risk ${storm.level.en.toLowerCase()}, sea ${marine.level.en.toLowerCase()}.`,
    };
  }

  return { level, dataAvailable, label: LABELS[level], reason, drivenBy, overrides };
}

export type ForecastConfidence = {
  level: "high" | "medium" | "low" | "unknown";
  label: { pt: string; en: string };
  detail: { pt: string; en: string };
};

export function forecastConfidence(
  agreements: Array<"high" | "medium" | "low" | "unknown">,
): ForecastConfidence {
  const known = agreements.filter((item) => item !== "unknown");
  if (known.length === 0) {
    return {
      level: "unknown",
      label: { pt: "Indisponível", en: "Unavailable" },
      detail: {
        pt: "Comparação entre modelos não disponível no momento.",
        en: "Model comparison unavailable right now.",
      },
    };
  }
  const lows = known.filter((item) => item === "low").length;
  const highs = known.filter((item) => item === "high").length;
  const ratio = highs / known.length;
  const level = lows / known.length > 0.35 ? "low" : ratio > 0.6 ? "high" : "medium";
  const labels = {
    high: { pt: "Alta", en: "High" },
    medium: { pt: "Média", en: "Medium" },
    low: { pt: "Baixa", en: "Low" },
  } as const;
  return {
    level,
    label: labels[level],
    detail: {
      pt: `${highs} de ${known.length} comparações com convergência alta entre ECMWF, GFS e ICON.`,
      en: `${highs} of ${known.length} comparisons show high agreement between ECMWF, GFS and ICON.`,
    },
  };
}
