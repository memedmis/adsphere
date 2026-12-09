'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Filter,
  Globe,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  MousePointerClick,
  Phone,
  Search,
  ShieldCheck,
  User,
  Megaphone,
  CreditCard,
  Target
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { formatCurrency, cn } from '@/lib/utils';
/* ──────────────────────────────────────────────
 * Native Date Formatter
 * ────────────────────────────────────────────── */
function formatDate(dateString: string, includeTime = false, short = false) {
  if (!dateString) return 'Belirsiz';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return 'Belirsiz';
    if (short) {
      return new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'short' }).format(d);
    }
    if (includeTime) {
      return new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
    }
    return new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
  } catch (e) {
    return 'Belirsiz';
  }
}

/* ──────────────────────────────────────────────
 * Bileşen: Timeline (Orta Alan)
 * ────────────────────────────────────────────── */

function TimelineEvent({ event }: { event: any }) {
  // Basit bir ikon/renk eşleştirmesi yapıyoruz (Etkinlik türüne göre)
  let Icon = Activity;
  let colorClass = 'bg-muted text-muted-foreground';
  
  const type = event.type || '';
  if (type.includes('AD_CLICK')) { Icon = MousePointerClick; colorClass = 'bg-blue-500/10 text-blue-500'; }
  else if (type.includes('PAGE_VIEW')) { Icon = Globe; colorClass = 'bg-indigo-500/10 text-indigo-500'; }
  else if (type.includes('FORM')) { Icon = FileText; colorClass = 'bg-orange-500/10 text-orange-500'; }
  else if (type.includes('WHATSAPP')) { Icon = MessageCircle; colorClass = 'bg-emerald-500/10 text-emerald-500'; }
  else if (type.includes('QUOTE')) { Icon = CreditCard; colorClass = 'bg-amber-500/10 text-amber-500'; }
  else if (type.includes('DEAL') || type.includes('LEAD')) { Icon = Target; colorClass = 'bg-rose-500/10 text-rose-500'; }

  return (
    <div className="relative pb-8 last:pb-0">
      <div className="absolute left-5 top-5 -ml-px h-full w-0.5 bg-border/50" aria-hidden="true" />
      <div className="relative flex items-start space-x-4">
        <div className={cn("relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-background shadow-sm", colorClass)}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 pt-1.5">
          <div className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground mr-2">
              {event.title || event.type || 'Bilinmeyen Etkinlik'}
            </span>
            {event.timestamp && (
              <span className="whitespace-nowrap text-xs">
                {formatDate(event.timestamp, true)}
              </span>
            )}
          </div>
          <div className="mt-1 text-sm text-muted-foreground/80">
            {event.description || (event.metadata ? JSON.stringify(event.metadata) : 'Detay bulunmuyor.')}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * Bileşen: Profil Özet Satırı (Sağ Panel)
 * ────────────────────────────────────────────── */

function ProfileRow({ icon: Icon, label, value }: { icon: any; label: string; value?: string | number }) {
  return (
    <div className="flex items-center justify-between py-2 text-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4 opacity-70" />
        <span>{label}</span>
      </div>
      <span className="font-medium text-foreground text-right">{value || 'Belirsiz'}</span>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * Ana Sayfa
 * ────────────────────────────────────────────── */

export default function JourneyPage() {
  const token = getAccessToken();
  const { organizationId } = useOrganization();
  
  // State: Arama & Seçim
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);

  // Sol Panel: Liste Sorgusu
  const personsQuery = useQuery({
    queryKey: ['journey-persons', organizationId, query],
    queryFn: () => api.listPersons(organizationId!, token!, { search: query || undefined }),
    enabled: Boolean(token && organizationId),
  });

  // Orta & Sağ Panel: Seçili Kişi Detay Sorgusu
  const journeyQuery = useQuery({
    queryKey: ['journey-detail', selectedPersonId],
    queryFn: () => api.getPersonJourney(selectedPersonId!, token!),
    enabled: Boolean(token && selectedPersonId),
  });

  const handleSearch = () => {
    setQuery(search);
    setSelectedPersonId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  return (
    <DashboardShell>
      {/* Container - Tam Ekran Master/Detail yapısı */}
      <div className="flex h-[calc(100vh-8rem)] w-full flex-col lg:flex-row gap-6 overflow-hidden">
        
        {/* ======================= 1. SOL PANEL (Liste) ======================= */}
        <div className="flex h-full w-full flex-col gap-4 lg:w-[350px] shrink-0 border-r border-border/50 pr-4 overflow-hidden">
          
          <div className="shrink-0 space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Müşteri Yolculuğu</h1>
              <p className="text-xs text-muted-foreground mt-1">Müşterinizi seçin ve uçtan uca yolculuğunu görün.</p>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="İsim, Tel, E-posta..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="pl-8 h-9"
                />
              </div>
              <Button variant="outline" size="icon" className="h-9 w-9 shrink-0">
                <Filter className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 scrollbar-thin pr-1 pb-4">
            {personsQuery.isLoading && (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
            )}
            
            {!personsQuery.isLoading && personsQuery.data?.items.length === 0 && (
              <div className="flex flex-col items-center justify-center h-40 text-center border border-dashed rounded-xl p-4 bg-muted/10">
                <User className="h-8 w-8 text-muted-foreground/40 mb-2" />
                <p className="text-sm font-medium">Müşteri bulunamadı</p>
                <p className="text-xs text-muted-foreground">Farklı bir arama yapmayı deneyin.</p>
              </div>
            )}

            {personsQuery.data?.items.map((person) => {
              const p = person as any;
              const isSelected = p.id === selectedPersonId;
              const name = p.displayName || p.primaryPhone || p.primaryEmail || 'İsimsiz';
              
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedPersonId(p.id)}
                  className={cn(
                    "flex w-full flex-col gap-2 rounded-xl border p-3 text-left transition-all duration-200 hover:shadow-sm",
                    isSelected 
                      ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20" 
                      : "border-border/50 bg-background hover:border-primary/30"
                  )}
                >
                  <div className="flex items-start justify-between w-full">
                    <span className="font-semibold text-sm truncate pr-2 text-foreground">{name}</span>
                    <Badge 
                      variant={p.totalPaidAmount > 0 ? "default" : p.totalApprovedAmount > 0 ? "outline" : "secondary"} 
                      className={cn("shrink-0 text-[10px] px-1.5 py-0", p.totalPaidAmount > 0 ? "bg-emerald-500 text-white hover:bg-emerald-600" : "")}
                    >
                      {p.totalPaidAmount > 0 ? 'Gerçek Müşteri' : p.totalApprovedAmount > 0 ? 'Teklifte' : 'Lead'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground w-full">
                    <span className="truncate">{p.primaryPhone || p.primaryEmail || 'İletişim yok'}</span>
                    <span className="shrink-0">{p.lastSeenAt ? formatDate(p.lastSeenAt, false, true) : '-'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ======================= SAĞ ALAN (Orta ve Sağ Panel) ======================= */}
        <div className="flex flex-1 flex-col overflow-hidden">
          
          {!selectedPersonId ? (
            /* BOŞ DURUM */
            <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/5">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted/50 mb-4">
                <MousePointerClick className="h-8 w-8 text-muted-foreground/50" />
              </div>
              <h2 className="text-xl font-semibold text-foreground">Henüz yolculuk verisi bulunmuyor.</h2>
              <p className="text-sm text-muted-foreground mt-2 max-w-sm text-center">
                Sol panelden bir müşteri seçtiğinizde veya ilk lead oluştuğunda burada reklamdan satışa tüm zaman çizelgesi (timeline) görüntülenecektir.
              </p>
            </div>
          ) : journeyQuery.isLoading ? (
            /* YÜKLENİYOR DURUMU */
            <div className="p-6 space-y-6">
              <Skeleton className="h-24 w-full rounded-xl" />
              <div className="grid grid-cols-3 gap-6">
                <div className="col-span-2 space-y-4">
                  <Skeleton className="h-32 w-full rounded-xl" />
                  <Skeleton className="h-32 w-full rounded-xl" />
                </div>
                <div className="col-span-1 space-y-4">
                  <Skeleton className="h-96 w-full rounded-xl" />
                </div>
              </div>
            </div>
          ) : (
            /* VERİ GÖSTERİM DURUMU */
            <div className="flex h-full w-full flex-col lg:flex-row gap-6 overflow-hidden pb-4">
              
              {/* 2. ORTA PANEL (Timeline) */}
              <div className="flex flex-1 flex-col overflow-hidden">
                
                {/* Üst Özet Kartları (Yolculuk Özeti) */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0 mb-6">
                  <Card className="bg-background/50 border-border/50">
                    <CardContent className="p-3">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground/70">İlk Temas</p>
                      <p className="text-sm font-semibold mt-1 truncate text-foreground">
                        {journeyQuery.data?.timeline?.[0]?.timestamp ? formatDate(journeyQuery.data.timeline[0].timestamp as string) : 'Belirsiz'}
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="bg-background/50 border-border/50">
                    <CardContent className="p-3">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground/70">Toplam Dokunuş</p>
                      <p className="text-sm font-semibold mt-1 text-foreground">{journeyQuery.data?.timeline?.length || 0} Adım</p>
                    </CardContent>
                  </Card>
                  <Card className="bg-background/50 border-border/50">
                    <CardContent className="p-3">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground/70">Teklif Durumu</p>
                      <p className="text-sm font-semibold mt-1 text-foreground">
                        {(journeyQuery.data?.quotes?.length ?? 0) > 0 ? `${journeyQuery.data?.quotes?.length} Teklif Verildi` : 'Teklif Yok'}
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="bg-background/50 border-border/50">
                    <CardContent className="p-3">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground/70">Gerçek Müşteri mı?</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        {((journeyQuery.data?.person as any)?.totalPaidAmount ?? 0) > 0 ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            <p className="text-sm font-semibold text-foreground">Evet, Müşteri</p>
                          </>
                        ) : ((journeyQuery.data?.person as any)?.totalApprovedAmount ?? 0) > 0 ? (
                          <>
                            <Clock className="h-4 w-4 text-amber-500" />
                            <p className="text-sm font-semibold text-foreground">Ödeme Bekliyor</p>
                          </>
                        ) : (
                          <>
                            <Activity className="h-4 w-4 text-muted-foreground" />
                            <p className="text-sm font-semibold text-foreground">Hayır, Bekliyor</p>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Timeline Akışı */}
                <Card className="flex-1 flex flex-col border-border/50 overflow-hidden">
                  <CardHeader className="border-b border-border/40 bg-muted/10 pb-4 pt-4 shrink-0">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="h-4 w-4 text-primary" /> 
                      Operasyonel Zaman Çizelgesi
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-y-auto p-6 scrollbar-thin">
                    {!journeyQuery.data?.timeline || journeyQuery.data.timeline.length === 0 ? (
                      <div className="text-center text-sm text-muted-foreground py-10">Kayıtlı bir etkinlik bulunmuyor.</div>
                    ) : (
                      <div className="relative">
                        {journeyQuery.data.timeline.map((event: any, idx: number) => (
                          <TimelineEvent key={event.id || idx} event={event} />
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* 3. SAĞ PANEL (Profil Özeti) */}
              <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 overflow-y-auto scrollbar-thin">
                <div className="space-y-4 pr-1">
                  
                  {/* Kimlik Kartı */}
                  <Card className="border-border/50 bg-gradient-to-b from-primary/5 to-transparent">
                    <CardContent className="p-5 flex flex-col items-center text-center">
                      <div className="h-16 w-16 rounded-full bg-background border-2 border-primary/20 flex items-center justify-center mb-3 shadow-sm">
                        <User className="h-8 w-8 text-primary/60" />
                      </div>
                      <h3 className="font-bold text-lg text-foreground truncate w-full">
                        {(journeyQuery.data?.person as any)?.displayName || 'İsimsiz Kayıt'}
                      </h3>
                      <Badge variant="outline" className="mt-2 bg-background">Güven Skoru: Yüksek</Badge>
                    </CardContent>
                  </Card>

                  {/* İletişim & Özellikler */}
                  <Card className="border-border/50">
                    <CardHeader className="pb-2 pt-4">
                      <CardTitle className="text-sm font-semibold text-foreground/80">Kişi Detayları</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1">
                      <ProfileRow icon={Phone} label="Telefon" value={(journeyQuery.data?.person as any)?.primaryPhone} />
                      <ProfileRow icon={Mail} label="E-posta" value={(journeyQuery.data?.person as any)?.primaryEmail} />
                      <ProfileRow icon={MapPin} label="Ülke" value={(journeyQuery.data?.person as any)?.country || 'Bilinmiyor'} />
                      <ProfileRow icon={Calendar} label="Oluşturulma" value={(journeyQuery.data?.person as any)?.createdAt ? formatDate((journeyQuery.data?.person as any).createdAt) : undefined} />
                    </CardContent>
                  </Card>

                  {/* Kaynak & Reklam */}
                  <Card className="border-border/50">
                    <CardHeader className="pb-2 pt-4">
                      <CardTitle className="text-sm font-semibold text-foreground/80">Kaynak Atfı (Attribution)</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1">
                      <ProfileRow icon={Megaphone} label="Reklam Kanalı" value={(journeyQuery.data?.canonicalAttribution as any)?.source} />
                      <ProfileRow icon={Target} label="Kampanya" value={(journeyQuery.data?.canonicalAttribution as any)?.campaign} />
                      <ProfileRow icon={Globe} label="Landing Page" value={(journeyQuery.data?.canonicalAttribution as any)?.landingPage} />
                      <ProfileRow icon={Link2} label="Lead Kaynağı" value={(journeyQuery.data?.canonicalAttribution as any)?.medium} />
                    </CardContent>
                  </Card>

                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
