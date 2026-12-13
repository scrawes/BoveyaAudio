import { useEffect, useState, useSyncExternalStore } from "react";
import { TelemetryData } from "../types/dsp";

export const DEFAULT_TELEMETRY: TelemetryData = {
  inputPeakDb: -60,
  outputPeakDb: -60,
  gainReductionDb: 0,
  gateOpen: false,
  cpuLoadPercent: 0,
  latencyMs: 0,
  spectrum: new Array(32).fill(0.04),
  bandGrDb: [0, 0, 0],
  eqSpectrum: [],
};

let current: TelemetryData = DEFAULT_TELEMETRY;
const listeners = new Set<() => void>();

export const getTelemetry = (): TelemetryData => current;

export const setTelemetry = (next: TelemetryData): void => {
  current = next;
  listeners.forEach((l) => l());
};

export const resetTelemetry = (): void => {
  if (current === DEFAULT_TELEMETRY) return;
  current = DEFAULT_TELEMETRY;
  listeners.forEach((l) => l());
};

export const subscribeTelemetry = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useTelemetry = (): TelemetryData =>
  useSyncExternalStore(subscribeTelemetry, getTelemetry, getTelemetry);

export function useTelemetrySlice<T>(
  selector: (t: TelemetryData) => T,
  eq: (a: T, b: T) => boolean = Object.is
): T {
  const [val, setVal] = useState<T>(() => selector(current));
  useEffect(() => {
    setVal((prev) => {
      const next = selector(current);
      return eq(prev, next) ? prev : next;
    });
    return subscribeTelemetry(() => {
      const next = selector(current);
      setVal((prev) => (eq(prev, next) ? prev : next));
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return val;
}
