'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Inbox,
  Link2,
  MessageCircle,
  MousePointerClick,
  PanelLeft,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { formatCurrency, cn } from '@/lib/utils';

/* ──────────────────────────────────────────────
 * Tip Tanımlamaları
 * ────────────────────────────────────────────── */

type MatchingData = {
  stats?: {
    totalMatchedPersons?: number;
    pendingReview?: number;
    unmatchedLeads?: number;
    unmatchedWhatsapp?: number;
    unmatchedQuotes?: number;
    averageConfidenceScore?: number;
  };
  attribution?: {
    topSources?: Array<{ name: string; count: number; revenue: number }>;
    topCampaigns?: Array<{ name: string; count: number; revenue: number }>;
    topLandingPages?: Array<{ name: string; count: number; revenue: number }>;
  };
  pendingReviews?: Array<{
    id: string;
    score: number;
    confidenceBandLabel?: string;
    outcomeLabel?: string;
    person?: { id: string; displayName?: string | null };
  }>;
  unmatchedWhatsapp?: Array<{ id: string; phone: string; displayName?: string | null }>;
};

/* ──────────────────────────────────────────────
 * Bileşen: Empty State
 * ────────────────────────────────────────────── */

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 bg-muted/20 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40 text-muted-foreground/60">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-[250px] text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * Bileşen: Ana Stat Kartı
 * ────────────────────────────────────────────── */

function StatCard({
  icon: Icon,
  label,
  value,
  description,
  colorClass,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  description?: string;
  colorClass: string;
}) {
  return (
    <Card className="overflow-hidden border-border/50 bg-background/50 backdrop-blur-sm transition-shadow hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-center gap-4">
          <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', colorClass)}>
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <div className="flex items-baseline gap-2">
              <h4 className="text-2xl font-bold tracking-tight text-foreground">{value}</h4>
              {description && <span className="text-xs font-medium text-muted-foreground/80">{description}</span>}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ──────────────────────────────────────────────
 * Bileşen: Lider Tablosu (Leaderboard)
 * ────────────────────────────────────────────── */

function LeaderboardCard({
  title,
  icon: Icon,
  items,
  emptyTitle,
  emptyDesc,
}: {
  title: string;
  icon: React.ElementType;
  items: Array<{ name: string; count: number; revenue: number }>;
  emptyTitle: string;
  emptyDesc: string;
}) {
  return (
    <Card className="flex h-full flex-col border-border/50">
      <CardHeader className="flex flex-row items-center gap-2 space-y-0 pb-4">
        <Icon className="h-4 w-4 text-primary/70" />
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        {items.length === 0 ? (
          <EmptyState icon={Inbox} title={emptyTitle} description={emptyDesc} />
        ) : (
          <div className="space-y-4">
            {items.map((item, index) => (
              <div key={item.name} className="flex items-center gap-3">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                  {index + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium leading-none text-foreground">{item.name}</p>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" /> {item.count} Kayıt
                    </span>
                    <span>•</span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(item.revenue, 'TRY')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ──────────────────────────────────────────────
 * Ana Sayfa
 * ────────────────────────────────────────────── */

export default function MatchingCenterPage() {
  const token = getAccessToken();
  const { organizationId } = useOrganization();

  const centerQuery = useQuery({
    queryKey: ['matching-center', organizationId],
    queryFn: () => api.getMatchingCenter(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  const data = centerQuery.data as MatchingData | undefined;
  const stats = data?.stats;
  const pending = data?.pendingReviews ?? [];

  return (
    <DashboardShell>
      <div className="w-full space-y-8">
        
        {/* Üst Başlık Bölümü */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Eşleştirme Merkezi</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Reklamlardan, WhatsApp'tan ve CRM'den gelen tüm müşteri iletişimlerini otomatik birleştirin.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
            </span>
            Sistem Aktif ve İzleniyor
          </div>
        </div>

        {centerQuery.isLoading ? (
          <div className="space-y-6">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        ) : (
          <>
            {/* 4 Ana Metrik */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                icon={UserCheck}
                label="Eşleşen Kayıtlar"
                value={stats?.totalMatchedPersons ?? 0}
                description="Tamamlandı"
                colorClass="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              />
              <StatCard
                icon={Clock}
                label="Bekleyen Eşleştirmeler"
                value={stats?.pendingReview ?? 0}
                description="İncelenecek"
                colorClass="bg-amber-500/10 text-amber-600 dark:text-amber-400"
              />
              <StatCard
                icon={AlertCircle}
                label="Manuel İnceleme"
                value={(stats?.unmatchedWhatsapp ?? 0) + (stats?.unmatchedQuotes ?? 0)}
                description="Eksik Veri"
                colorClass="bg-rose-500/10 text-rose-600 dark:text-rose-400"
              />
              <StatCard
                icon={ShieldCheck}
                label="Güven Oranı"
                value={`%${stats?.averageConfidenceScore ?? 0}`}
                description="Sistem Başarısı"
                colorClass="bg-blue-500/10 text-blue-600 dark:text-blue-400"
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              
              {/* Sol Sütun: Bekleyen Listesi (2 Kolon) */}
              <div className="lg:col-span-2">
                <Card className="h-full border-border/50">
                  <CardHeader className="flex flex-row items-center justify-between pb-4">
                    <div>
                      <CardTitle className="text-lg font-semibold">İşlem Bekleyen Müşteriler</CardTitle>
                      <p className="text-sm text-muted-foreground">Otomatik eşleşemeyen ve onayınızı bekleyen kayıtlar.</p>
                    </div>
                    {pending.length > 0 && (
                      <Badge variant="secondary" className="font-semibold">{pending.length} Bekleyen</Badge>
                    )}
                  </CardHeader>
                  <CardContent>
                    {pending.length === 0 ? (
                      <EmptyState
                        icon={CheckCircle2}
                        title="Harika! Bekleyen işlem yok."
                        description="Sistem tüm müşterileri başarıyla eşleştirdi veya yeni kayıt gelmedi."
                      />
                    ) : (
                      <div className="space-y-3">
                        {pending.map((item) => (
                          <Link
                            key={item.id}
                            href={item.person?.id ? `/dashboard/matching/${item.person.id}` : '#'}
                            className="group flex flex-col justify-between gap-3 rounded-xl border border-border/50 bg-muted/10 p-4 transition-all hover:border-primary/30 hover:bg-muted/30 sm:flex-row sm:items-center"
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background shadow-sm">
                                <Users className="h-5 w-5 text-muted-foreground group-hover:text-primary" />
                              </div>
                              <div>
                                <h4 className="text-sm font-semibold text-foreground group-hover:text-primary">
                                  {item.person?.displayName ?? 'İsimsiz Müşteri'}
                                </h4>
                                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                                  <Badge variant="outline" className="h-5 rounded-md px-1.5 text-[10px] font-normal">
                                    Sistem Önerisi
                                  </Badge>
                                  <span>{item.outcomeLabel || 'İnceleme Gerekli'}</span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end gap-4">
                              <div className="text-right">
                                <p className="text-xs text-muted-foreground">Eşleşme Olasılığı</p>
                                <p className="text-sm font-bold text-foreground">%{item.score}</p>
                              </div>
                              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                                <ChevronRight className="h-4 w-4" />
                              </Button>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Sağ Sütun: Manuel İnceleme ve Son Eşleşenler */}
              <div className="space-y-6">
                
                {/* Son Eşleşen Kayıtlar */}
                <Card className="border-border/50 border-emerald-500/20 bg-emerald-500/5">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold text-emerald-700 dark:text-emerald-400">
                      <UserCheck className="h-4 w-4" />
                      Son Eşleşen Kayıtlar
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {/* Fake veri kullanılmayacak, sadece Journey yönlendirmesi */}
                      <p className="text-sm text-muted-foreground mb-4">
                        Tamamlanan tüm müşteri eşleşmelerini ve detaylarını Müşteri Yolculuğu sayfasından inceleyebilirsiniz.
                      </p>
                      <Button variant="outline" size="sm" className="w-full bg-background" asChild>
                        <Link href="/dashboard/journey">
                          Tüm Eşleşenleri Gör
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/50 bg-primary/5">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold">
                      <MessageCircle className="h-4 w-4 text-primary" />
                      Eksik WhatsApp Kayıtları
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-foreground">
                      {stats?.unmatchedWhatsapp ?? 0}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      WhatsApp'tan yazan ancak CRM'de kaydı bulunamayan müşteriler.
                    </p>
                    <Button variant="outline" size="sm" className="mt-4 w-full bg-background" asChild>
                      <Link href="/dashboard/whatsapp-sync">
                        Detayları İncele
                      </Link>
                    </Button>
                  </CardContent>
                </Card>

                <Card className="border-border/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold">
                      <Link2 className="h-4 w-4 text-muted-foreground" />
                      Nasıl Çalışır?
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Sistem gelen tüm formları, e-postaları ve WhatsApp mesajlarını otomatik inceler. Aynı telefon veya e-posta adresine sahip kayıtlar <strong>tek bir müşteri profili</strong> altında birleştirilir. Sistem emin olamadığı durumlarda (%60 altı güven oranı), işlemi onayınıza sunar.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Alt Liderlik Tabloları */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <LeaderboardCard
                title="En Çok Eşleşen Kaynaklar"
                icon={TrendingUp}
                items={data?.attribution?.topSources ?? []}
                emptyTitle="Henüz kaynak verisi yok"
                emptyDesc="Müşteri kaynakları belirlendiğinde burada listelenecektir."
              />
              <LeaderboardCard
                title="En Başarılı Kampanyalar"
                icon={MousePointerClick}
                items={data?.attribution?.topCampaigns ?? []}
                emptyTitle="Kampanya verisi yok"
                emptyDesc="Reklam kampanyalarından veri akışı başladığında burada görüntülenecektir."
              />
              <LeaderboardCard
                title="En Başarılı Web Sayfaları"
                icon={PanelLeft}
                items={data?.attribution?.topLandingPages ?? []}
                emptyTitle="Sayfa verisi yok"
                emptyDesc="Ziyaretçilerin form doldurduğu sayfalar burada analiz edilecektir."
              />
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
