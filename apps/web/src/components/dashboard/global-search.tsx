'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

interface GlobalSearchProps {
  organizationId?: string;
}

export function GlobalSearch({ organizationId }: GlobalSearchProps) {
  const { t } = useTranslation();
  const token = getAccessToken();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const searchQuery = useQuery({
    queryKey: ['search', organizationId, debounced],
    queryFn: () => api.search(organizationId!, token!, debounced),
    enabled: Boolean(token && organizationId && debounced.length >= 2),
  });

  const results = searchQuery.data;
  const hasResults =
    results &&
    (results.campaigns.length > 0 ||
      results.keywords.length > 0 ||
      results.queries.length > 0 ||
      results.metaCampaigns.length > 0);

  return (
    <div className="relative w-full max-w-xl flex-1">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={t('searchPlaceholder')}
        className="pl-9 h-9"
      />

      {open && debounced.length >= 2 && (
        <div className="absolute top-full z-50 mt-1 w-full rounded-lg border bg-background shadow-lg max-h-80 overflow-auto">
          {searchQuery.isLoading && (
            <p className="p-3 text-sm text-muted-foreground">{t('loading')}</p>
          )}
          {!searchQuery.isLoading && !hasResults && (
            <p className="p-3 text-sm text-muted-foreground">{t('searchNoResults')}</p>
          )}
          {results?.campaigns.map((item) => (
            <div key={item.id} className="border-b px-3 py-2 text-sm">
              <p className="font-medium">{item.name}</p>
              <p className="text-xs text-muted-foreground">
                {t('campaign')} · {item.status}
              </p>
            </div>
          ))}
          {results?.keywords.map((item) => (
            <div key={item.id} className="border-b px-3 py-2 text-sm">
              <p className="font-medium">{item.text}</p>
              <p className="text-xs text-muted-foreground">
                {t('clicks')}: {item.clicks}
              </p>
            </div>
          ))}
          {results?.queries.map((item) => (
            <div key={item.id} className="border-b px-3 py-2 text-sm">
              <p className="font-medium">{item.query}</p>
              <p className="text-xs text-muted-foreground">
                Search Console · {t('clicks')}: {item.clicks}
              </p>
            </div>
          ))}
          {results?.metaCampaigns.map((item) => (
            <div key={item.id} className="border-b px-3 py-2 text-sm">
              <p className="font-medium">{item.name}</p>
              <p className="text-xs text-muted-foreground">
                Meta · {t('spend')}: {item.spend.toFixed(2)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
