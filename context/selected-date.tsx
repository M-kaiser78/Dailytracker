import { createContext, useContext, useMemo, useState } from "react";

import { todayKey } from "@/shared/date";

type SelectedDateValue = {
  /** The calendar day being browsed or logged (YYYY-MM-DD). */
  date: string;
  /** Today's key according to the device clock. */
  today: string;
  setDate: (date: string) => void;
  goToToday: () => void;
};

const SelectedDateContext = createContext<SelectedDateValue | null>(null);

export function SelectedDateProvider({ children }: { children: React.ReactNode }) {
  const today = todayKey();
  const [date, setDate] = useState(today);
  const value = useMemo(
    () => ({ date, today, setDate, goToToday: () => setDate(today) }),
    [date, today],
  );
  return <SelectedDateContext.Provider value={value}>{children}</SelectedDateContext.Provider>;
}

export function useSelectedDate() {
  const ctx = useContext(SelectedDateContext);
  if (!ctx) throw new Error("useSelectedDate must be used within SelectedDateProvider");
  return ctx;
}
