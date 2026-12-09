'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

type Organization = {
  id: string;
  name: string;
  slug: string;
  type: string;
  connectedAccounts: Array<{
    id: string;
    provider: string;
    accountName: string | null;
    metadata?: { type?: string };
    lastSyncAt?: string | null;
    lastSyncError?: string | null;
  }>;
};

type OrganizationContextValue = {
  organizations: Organization[];
  organizationId: string;
  organization: Organization | undefined;
  setOrganizationId: (id: string) => void;
  isLoading: boolean;
};

const OrganizationContext = createContext<OrganizationContextValue | null>(null);
const STORAGE_KEY = 'adsphere-org-id';

export function OrganizationProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const token = getAccessToken();
  const [organizationId, setOrganizationIdState] = useState(() => {
    if (typeof window === 'undefined') return '';
    return localStorage.getItem(STORAGE_KEY) || '';
  });
  const isAuthRoute = pathname?.startsWith('/auth');

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.getOrganizations(getAccessToken()!),
    enabled: Boolean(token) && !isAuthRoute,
    retry: false,
    staleTime: 10 * 60_000,
  });

  useEffect(() => {
    if (!orgsQuery.data?.length) return;
    const stored = localStorage.getItem(STORAGE_KEY);
    const valid = orgsQuery.data.find((o) => o.id === stored);
    setOrganizationIdState((current) => {
      if (current && orgsQuery.data.some((o) => o.id === current)) return current;
      return valid?.id || orgsQuery.data[0].id;
    });
  }, [orgsQuery.data]);

  function setOrganizationId(id: string) {
    setOrganizationIdState(id);
    localStorage.setItem(STORAGE_KEY, id);
  }

  const organization = orgsQuery.data?.find((o) => o.id === organizationId);

  return (
    <OrganizationContext.Provider
      value={{
        organizations: orgsQuery.data || [],
        organizationId,
        organization,
        setOrganizationId,
        isLoading: orgsQuery.isLoading,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const ctx = useContext(OrganizationContext);
  if (!ctx) throw new Error('useOrganization must be used within OrganizationProvider');
  return ctx;
}
