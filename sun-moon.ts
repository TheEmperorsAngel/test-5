import * as SunCalc from "suncalc";

export type SunMoon = {
  sunrise: string | null;
  sunset: string | null;
  solarNoon: string | null;
  dayLengthMinutes: number | null;
  civilDawn: string | null;
  civilDusk: string | null;
  moonPhase: number;
  moonPhaseLabel: { pt: string; en: string };
  moonIllumination: number;
  moonrise: string | null;
  moonset: string | null;
};

function iso(date: Date | undefined | null): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function phaseLabel(phase: number): { pt: string; en: string } {
  if (phase < 0.03 || phase > 0.97) return { pt: "Lua nova", en: "New moon" };
  if (phase < 0.22) return { pt: "Crescente côncava", en: "Waxing crescent" };
  if (phase < 0.28) return { pt: "Quarto crescente", en: "First quarter" };
  if (phase < 0.47) return { pt: "Crescente gibosa", en: "Waxing gibbous" };
  if (phase < 0.53) return { pt: "Lua cheia", en: "Full moon" };
  if (phase < 0.72) return { pt: "Minguante gibosa", en: "Waning gibbous" };
  if (phase < 0.78) return { pt: "Quarto minguante", en: "Last quarter" };
  return { pt: "Minguante côncava", en: "Waning crescent" };
}

/** Astronomical values computed locally with SunCalc — no external call. */
export function sunMoonFor(latitude: number, longitude: number, date = new Date()): SunMoon {
  const times = SunCalc.getTimes(date, latitude, longitude);
  const moon = SunCalc.getMoonIllumination(date);
  const moonTimes = SunCalc.getMoonTimes(date, latitude, longitude);
  const dayLength =
    times.sunrise && times.sunset && !Number.isNaN(times.sunrise.getTime())
      ? Math.round((times.sunset.getTime() - times.sunrise.getTime()) / 60000)
      : null;

  return {
    sunrise: iso(times.sunrise),
    sunset: iso(times.sunset),
    solarNoon: iso(times.solarNoon),
    dayLengthMinutes: dayLength,
    civilDawn: iso(times.dawn),
    civilDusk: iso(times.dusk),
    moonPhase: Number(moon.phase.toFixed(3)),
    moonPhaseLabel: phaseLabel(moon.phase),
    moonIllumination: Number((moon.fraction * 100).toFixed(1)),
    moonrise: iso(moonTimes.rise),
    moonset: iso(moonTimes.set),
  };
}
