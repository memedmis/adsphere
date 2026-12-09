'use client';

import { createContext, useContext } from 'react';

const DashboardShellContext = createContext(false);

export function DashboardShellProvider({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShellContext.Provider value={true}>{children}</DashboardShellContext.Provider>
  );
}

export function useInDashboardShell() {
  return useContext(DashboardShellContext);
}
