'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleDollarSign,
  Clock,
  Cpu,
  CreditCard,
  Database,
  FileSpreadsheet,
  FileText,
  Filter,
  Globe,
  HardDrive,
  HeartPulse,
  HelpCircle,
  Key,
  Layers,
  LayoutDashboard,
  LineChart,
  Link2,
  Lock,
  Megaphone,
  MousePointerClick,
  PieChart,
  Plug,
  Printer,
  RefreshCw,
  Route,
  Search,
  Server,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Target,
  TrendingUp,
  Users,
  Wallet,
  Webhook,
  XCircle,
  Zap,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { PageShell } from '@/components/dashboard/page-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function BilgiMasterRehberiPage() {
  const [activeFaq, setActiveFaq] = useState<string | null>('faq-1');

  const toggleFaq = (id: string) => {
    setActiveFaq((prev) => (prev === id ? null : id));
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const tocItems = [
    { id: 'sec-1', label: '1. Sistem Hakkında', icon: BookOpen },
    { id: 'sec-2', label: '2. Dashboard Haritası', icon: LayoutDashboard },
    { id: 'sec-3', label: '3. Veri Akışı', icon: Activity },
    { id: 'sec-4', label: '4. Kimlik Grafiği', icon: Cpu },
    { id: 'sec-5', label: '5. Akıllı Eşleştirme', icon: Zap },
    { id: 'sec-6', label: '6. Müşteri Yolculuğu', icon: Route },
    { id: 'sec-7', label: '7. Dashboard Modülleri', icon: Layers },
    { id: 'sec-8', label: '8. KPI Sözlüğü', icon: FileText },
    { id: 'sec-9', label: '9. Entegrasyonlar', icon: Plug },
    { id: 'sec-10', label: '10. Sistem Mimarisi', icon: Server },
    { id: 'sec-11', label: '11. API Akışları & Webhook', icon: Webhook },
    { id: 'sec-12', label: '12. Yapay Zeka Modelleri', icon: Bot },
    { id: 'sec-13', label: '13. Kullanım Görünümleri', icon: Users },
    { id: 'sec-14', label: '14. Örnek Senaryo', icon: Clock },
    { id: 'sec-15', label: '15. Sık Sorulan Sorular', icon: HelpCircle },
    { id: 'sec-16', label: '16. Örnek Akış Kartları', icon: Sparkles },
    { id: 'sec-17', label: '17. Eşleştirme Karar Ağacı', icon: Cpu },
    { id: 'sec-18', label: '18. İşletme Rol Matrisi', icon: Stethoscope },
    { id: 'sec-19', label: '19. Operasyon SSS', icon: Globe },
    { id: 'sec-20', label: '20. İşletme Canlıya Alma Listesi', icon: ShieldCheck },
  ];

  const dashboardMap = [
    { name: 'Genel Bakış', desc: 'Canlı harcama, net ciro ve anlık performans göstergeleri', route: '/dashboard', icon: LayoutDashboard, color: 'text-primary bg-primary/10 border-primary/20' },
    { name: 'Müşteri Yolculuğu', desc: 'Müşterinin reklama tıklamasından tahsilata zaman tüneli', route: '/dashboard/journey', icon: Route, color: 'text-sky-500 bg-sky-500/10 border-sky-500/20' },
    { name: 'Eşleştirme Merkezi', desc: 'Kimlik çakıştırma ve yapay zeka öneri havuzu', route: '/dashboard/matching', icon: Cpu, color: 'text-purple-500 bg-purple-500/10 border-purple-500/20' },
    { name: 'Ciro & ROAS', desc: 'Net kar, harcama analizi ve yatırılan paranın getirisi', route: '/dashboard/revenue', icon: TrendingUp, color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20' },
    { name: 'Reklam Kanalları', desc: 'Google Ads & Meta Ads kampanya performans kırılımları', route: '/dashboard/campaigns', icon: Megaphone, color: 'text-amber-500 bg-amber-500/10 border-amber-500/20' },
    { name: 'Raporlama', desc: 'Otomatik kurumsal PDF ve Excel rapor dışa aktarımı', route: '/dashboard/reports', icon: FileText, color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20' },
    { name: 'Entegrasyonlar', desc: 'API, Bitrix24 CRM, Webmail ve POS veri bağlantıları', route: '/dashboard/integrations', icon: Plug, color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' },
    { name: 'Ayarlar', desc: 'Şirket profili, kullanıcı yetkileri ve sistem tercihleri', route: '/dashboard/settings', icon: Settings, color: 'text-slate-500 bg-slate-500/10 border-slate-500/20' },
  ];

  const dataFlowSteps = [
    { title: 'Google / Meta Ads', desc: 'Tıklama & Çerez Kaydı', step: '01' },
    { title: 'Açılış Sayfası', desc: 'gclid / fbclid Alımı', step: '02' },
    { title: 'Form / WhatsApp', desc: 'İletişim Başvurusu', step: '03' },
    { title: 'Webmail Parser', desc: 'Mail Ayrıştırma Servisi', step: '04' },
    { title: 'Kimlik Grafiği', desc: 'PersonID Tescili', step: '05' },
    { title: 'Eşleştirme Motoru', desc: 'Sinyal Skorlama', step: '06' },
    { title: 'Bitrix24 CRM', desc: 'Kişi & Fırsat Kaydı', step: '07' },
    { title: 'Teklif Sistemi', desc: 'Hizmet Fiyat Teklifi', step: '08' },
    { title: 'Banka / POS', desc: 'Gerçek Ödeme Girişi', step: '09' },
    { title: 'Ciro Attribution', desc: 'Reklama Bağlama', step: '10' },
    { title: 'Yapay Zeka', desc: 'Net ROAS Optimizasyonu', step: '11' },
    { title: 'Yönetim Paneli', desc: 'Net Kar Dashboard', step: '12' },
  ];

  const confidenceScores = [
    { signal: 'Telefon Numarası (E.164)', confidence: '100%', type: 'Kesin Eşleşme', badge: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30', desc: 'Uluslararası formatta tam telefon uyuşması (+90...)' },
    { signal: 'E-posta Adresi', confidence: '100%', type: 'Kesin Eşleşme', badge: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30', desc: 'Küçük harfe çevrilmiş tam e-posta uyuşması' },
    { signal: 'Bitrix24 Kişi Numarası', confidence: '100%', type: 'Kesin Eşleşme', badge: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30', desc: 'CRM rehber müşteri numarası çakışması' },
    { signal: 'Teklif Referans Numarası', confidence: '100%', type: 'Kesin Eşleşme', badge: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30', desc: 'Teklif sistemindeki fiyat teklifi referans kodu' },
    { signal: 'Ödeme Dekont Referansı', confidence: '100%', type: 'Kesin Eşleşme', badge: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30', desc: 'Banka işlem ve dekont referans numarası' },
    { signal: 'gclid (Google Tıklama Kodu)', confidence: '95%', type: 'Olasılıklı Eşleşme', badge: 'bg-sky-500/10 text-sky-600 border-sky-500/30', desc: 'Google Ads reklam tıklama çerez takibi' },
    { signal: 'fbclid (Meta Tıklama Kodu)', confidence: '95%', type: 'Olasılıklı Eşleşme', badge: 'bg-sky-500/10 text-sky-600 border-sky-500/30', desc: 'Facebook / Instagram reklam çerez takibi' },
    { signal: 'UTM Kampanya Kodu', confidence: '90%', type: 'Olasılıklı Eşleşme', badge: 'bg-sky-500/10 text-sky-600 border-sky-500/30', desc: 'Reklam kaynağı ve kampanya çerez takibi' },
    { signal: 'Ad Soyad + Telefon', confidence: '98%', type: 'Karma Eşleşme', badge: 'bg-amber-500/10 text-amber-600 border-amber-500/30', desc: 'Kombine ad ve telefon araması ile doğrulama' },
    { signal: 'Ad Soyad + E-posta', confidence: '98%', type: 'Karma Eşleşme', badge: 'bg-amber-500/10 text-amber-600 border-amber-500/30', desc: 'Kombine ad ve e-posta araması ile doğrulama' },
  ];

  const kpiDictionary = [
    { title: 'ROAS (Reklam Getirisi)', formula: 'Ciro / Reklam Harcaması', desc: 'Reklama yatırılan 1 TL karşılığında kazanılan net ciro katı (Örn: 11x ROAS).', color: 'border-l-primary' },
    { title: 'ROI (Yatırım Getiri Oranı)', formula: 'Net Kar / Toplam Maliyet', desc: 'Tüm pazarlama ve operasyon maliyeti düşüldükten sonra kalan net kar yüzdesi.', color: 'border-l-emerald-500' },
    { title: 'CPA (Müşteri Maliyeti)', formula: 'Toplam Harcama / Müşteri Sayısı', desc: 'Tek bir ödeyen müşteri kazanmak için harcanan ortalama reklam bedeli.', color: 'border-l-amber-500' },
    { title: 'CAC (Edinme Maliyeti)', formula: 'Pazarlama + Satış Gideri / Müşteri', desc: 'Reklam, temsilci primi ve operasyon dahil toplam müşteri edinme gideri.', color: 'border-l-rose-500' },
    { title: 'CPL (Lead Maliyeti)', formula: 'Reklam Bütçesi / Form Sayısı', desc: 'Web sitesinden gelen tek bir iletişim veya randevu formu başvuru maliyeti.', color: 'border-l-sky-500' },
    { title: 'Dönüşüm Oranı (CR)', formula: '(Müşteri Sayısı / Ziyaretçi) x 100', desc: 'Web sitesine gelen toplam ziyaretçilerin satışa dönüşme yüzdesi.', color: 'border-l-indigo-500' },
    { title: 'Net Ciro (Net Revenue)', formula: 'Tahsilat - Vergiler & İadeler', desc: 'Banka hesabına geçen ve iadeler düşüldükten sonra kesinleşen şirket cirosu.', color: 'border-l-emerald-600' },
    { title: 'Net Kar (Net Profit)', formula: 'Net Ciro - Reklam Bütçesi', desc: 'Kasaya giren paradan reklam harcaması çıkarıldıktan sonra kalan kar tutarı.', color: 'border-l-purple-500' },
  ];

  const integrations = [
    { title: 'Google Ads API', type: 'Reklam Kanalı', desc: 'Tıklama, kelime maliyetleri ve gclid veri aktarımı.', icon: Megaphone },
    { title: 'Meta API (FB/IG)', type: 'Reklam Kanalı', desc: 'Facebook & Instagram reklam ve CAPI senkronizasyonu.', icon: Share2 },
    { title: 'GA4 Analitik API', type: 'Web Analitiği', desc: 'Web sitesi oturum, hemen çıkma ve sayfa gezinti verileri.', icon: BarChart3 },
    { title: 'Bitrix24 CRM', type: 'Müşteri Yönetimi', desc: 'Rehber kişileri ve satış fırsatlarının otomatik aktarımı.', icon: Database },
    { title: 'Webmail (E-posta)', type: 'E-posta Okuyucu', desc: 'Gelen form e-postalarının gövdesinden bilgi ayrıştırma.', icon: FileText },
    { title: 'WhatsApp Business', type: 'Mesajlaşma', desc: 'Gelen WhatsApp sohbet kaydı ve telefon eşleştirme.', icon: Smartphone },
    { title: 'Teklif API', type: 'Teklif Yazılımı', desc: 'Verilen fiyat tekliflerinin ve durumlarının otomatik çekilmesi.', icon: FileSpreadsheet },
    { title: 'Banka / POS', type: 'Finans Servisi', desc: 'Müşteri banka transferi ve müşteri ödeme kayıtları.', icon: CreditCard },
  ];

  const architectureLayers = [
    { layer: 'İzleme Katmanı (Tracking Layer)', desc: 'gclid, fbclid, UTM parametreleri ve web çerezlerinin toplanması.', code: 'L1' },
    { layer: 'Veri Toplama Katmanı (Collection Layer)', desc: 'Webmail okuyucu, form bildirimleri ve API veri alma katmanı.', code: 'L2' },
    { layer: 'Kimlik Katmanı (Identity Layer)', desc: 'PersonID (Tekil Kimlik) ve harici sistem bağlantılarının kurulması.', code: 'L3' },
    { layer: 'Eşleştirme Katmanı (Matching Layer)', desc: 'Akıllı Eşleştirme Motoru sinyal skorlama algoritması.', code: 'L4' },
    { layer: 'CRM Katmanı (CRM Layer)', desc: 'Bitrix24 rehber ve satış aşaması güncellemelerinin işlenmesi.', code: 'L5' },
    { layer: 'Finans Katmanı (Finance Layer)', desc: 'Fiyat teklifleri ve banka ödemelerinin nakit akışı takibi.', code: 'L6' },
    { layer: 'Analitik Katmanı (Analytics Layer)', desc: 'Çoklu temas ilişkisi ve net ROAS hesaplama katmanı.', code: 'L7' },
    { layer: 'Yapay Zeka Katmanı (AI Layer)', desc: 'Müşteri kalite skoru, bütçe tahmini ve anomali tespit modelleri.', code: 'L8' },
    { layer: 'Kullanıcı Arayüz Katmanı (Dashboard Layer)', desc: 'React & Next.js kurumsal kullanıcı yönetim paneli.', code: 'L9' },
  ];

  const aiFeatures = [
    { title: 'Müşteri Kalite Skoru', desc: 'Gelen potansiyel müşterinin satışa dönüşme ihtimalini yapay zeka ile puanlar.' },
    { title: 'Gelecek Ciro Tahmini', desc: 'Aktif tekliflerin ay sonunda ne kadar ciro getireceğini tahmin eder.' },
    { title: 'Kampanya Bütçe Önerisi', desc: 'Hangi reklam kampanyasının bütçesinin artırılması gerektiğini tavsiye eder.' },
    { title: 'Çift Kayıt Tespiti', desc: 'Farklı kanallardan gelen aynı kişiyi tespit edip birleştirir.' },
    { title: 'Olağandışı Harcama Tespiti', desc: 'Reklam bütçesindeki ani ve anlamsız yükselişlerde uyarı verir.' },
    { title: 'ROAS Bütçe Optimizasyonu', desc: 'En yüksek getirili reklam kanallarına bütçe yönlendirmesi önerir.' },
  ];

  const usageModes = [
    { title: 'Mikro Görünüm (Micro View)', role: 'Tek Müşteri İncelemesi', desc: 'Bir kişinin tıklamadan teklife ve ödemeye kadarki zaman tüneli.', color: 'from-blue-500/10 to-indigo-500/5 border-blue-500/30' },
    { title: 'Makro Görünüm (Macro View)', role: 'Şirket Genel Performansı', desc: 'Toplam reklam bütçesi, kasaya giren net ciro ve kar/zarar tablosu.', color: 'from-emerald-500/10 to-teal-500/5 border-emerald-500/30' },
    { title: 'Üst Yönetici Paneli (Executive View)', role: 'Yönetici & Patron Paneli', desc: 'Şirket sahipleri için yüksek seviye finansal göstergeler ve net ROI.', color: 'from-purple-500/10 to-pink-500/5 border-purple-500/30' },
    { title: 'Pazarlama Analizi (Marketing View)', role: 'Reklam Ekibi Paneli', desc: 'Google ve Meta reklam kanallarının tıklama ve form maliyeti analizi.', color: 'from-amber-500/10 to-orange-500/5 border-amber-500/30' },
    { title: 'Satış Analizi (Sales View)', role: 'Satış Temsilcisi Paneli', desc: 'Tekliflerin kabul oranları ve satış ekibinin kapatma başarısı.', color: 'from-sky-500/10 to-cyan-500/5 border-sky-500/30' },
    { title: 'Finans Analizi (Finance View)', role: 'Muhasebe & Finans Paneli', desc: 'Kasaya giren gerçek paralar, alacaklar ve nakit akışı takibi.', color: 'from-rose-500/10 to-red-500/5 border-rose-500/30' },
  ];

  const caseTimeline = [
    { time: 'Saat 08:52', title: 'Google Ads Reklam Tıklaması', desc: 'Müşteri Google\'da "İmplant Fiyatları" aradı ve reklama tıkladı. Tıklama kodu (gclid) kaydedildi (Kampanya Müşteri Edinme Reklam Bütçesi: 5.000 TL).' },
    { time: 'Saat 08:53', title: 'Web Sitesi İncelemesi', desc: 'Müşteri web sitesindeki hizmet bilgilerini inceledi ve WhatsApp butonuna bastı.' },
    { time: 'Saat 08:54', title: 'Form Başvurusu & E-posta', desc: 'Müşteri form doldurdu. E-posta okuyucu servisi maili okudu ve müşteriye tekil bir PersonID tanımladı.' },
    { time: 'Saat 08:55', title: 'WhatsApp Görüşmesi', desc: 'Müşteri danışmanı müşteri ile WhatsApp üzerinden ilk görüşmeyi gerçekleştirdi.' },
    { time: 'Saat 08:57', title: 'Bitrix24 CRM Kaydı', desc: 'Müşteri Bitrix24 CRM sisteminde otomatik olarak "Contact #4812" numarasıyla tescillendi.' },
    { time: 'Saat 09:05', title: 'Fiyat Teklifi', desc: 'İşletme satış ekibi teklif sistemi üzerinden müşteriye 60.000 TL tutarında hizmet teklifi tanzim etti.' },
    { time: '15 Gün Sonra', title: 'Banka Tahsilatı', desc: 'Müşteri hizmeti aldı ve banka hesabına 55.000 TL net ödeme yattı.' },
    { time: 'Otomatik', title: 'Ciro Bağlama (Attribution)', desc: 'Alınan 55.000 TL ciro ilk adımdaki Google Ads kampanyasına ciro olarak işlendi.' },
    { time: 'Tamamlandı', title: 'Zaman Tüneli Arşivi', desc: 'Net Kar: 50.000 TL | Reklam Getirisi (ROAS): 11x olarak sistem kayıtlarına geçti.' },
  ];

  const customerCardsFlow = [
    {
      step: '01',
      time: '08:52',
      title: 'REKLAM TIKLAMASI',
      badge: 'Google Ads Search',
      badgeColor: 'border-primary/40 text-primary bg-primary/10',
      icon: Megaphone,
      details: 'Müşteri Google\'da "İmplant Fiyatları" araması yaptı ve reklama tıkladı.',
      capturedData: [
        { key: 'Tıklama Kodu', val: 'gclid = Cj0KCQiA9...' },
        { key: 'Müşteri Bütçesi', val: '5.000 TL Reklam Harcaması' },
      ],
    },
    {
      step: '02',
      time: '08:54',
      title: 'LEAD BAŞVURUSU',
      badge: 'Webmail Ingestion',
      badgeColor: 'border-sky-500/40 text-sky-500 bg-sky-500/10',
      icon: MousePointerClick,
      details: 'Müşteri web sitesindeki formu doldurdu. E-posta okuyucu maili ayrıştırdı.',
      capturedData: [
        { key: 'Ad Soyad', val: 'Ahmet Yılmaz' },
        { key: 'Telefon', val: '+905321234567' },
      ],
    },
    {
      step: '03',
      time: '08:57',
      title: 'KİMLİK & CRM',
      badge: 'Bitrix24 CRM Sync',
      badgeColor: 'border-blue-600/40 text-blue-600 bg-blue-600/10',
      icon: Cpu,
      details: 'Smart Matching Engine tekil PersonID üretti ve Bitrix24 rehberine tescilledi.',
      capturedData: [
        { key: 'Müşteri Kimliği', val: 'PersonID: prs_8921a' },
        { key: 'CRM Numarası', val: 'Contact #4812' },
      ],
    },
    {
      step: '04',
      time: '09:05',
      title: 'TEKLİFDT TEKLİFİ',
      badge: 'Quote Proposal',
      badgeColor: 'border-amber-500/40 text-amber-500 bg-amber-500/10',
      icon: FileSpreadsheet,
      details: 'Müşteri danışmanı teklif sistemi üzerinden müşteriye hizmet teklifi tanzim etti.',
      capturedData: [
        { key: 'Teklif Tutarı', val: '60.000 TL' },
        { key: 'Teklif Durumu', val: 'APPROVED (Onaylandı)' },
      ],
    },
    {
      step: '05',
      time: '15 Gün',
      title: 'BANKA TAHSİLATI',
      badge: 'Payment Matched',
      badgeColor: 'border-emerald-500/40 text-emerald-500 bg-emerald-500/10',
      icon: CreditCard,
      details: 'Müşteri ödemeyi yaptı. 55.000 TL tahsilat ilk tıkladığı reklam kampanyasına işlendi.',
      capturedData: [
        { key: 'Net Tahsilat', val: '55.000 TL' },
        { key: 'İlişkilendirme', val: 'Google Ads #1029' },
      ],
    },
    {
      step: '06',
      time: 'Otomatik',
      title: 'ZAMAN TÜNELİ & NET KAR HESABI',
      badge: 'Attribution Complete',
      badgeColor: 'border-purple-500/40 text-purple-500 bg-purple-500/10',
      icon: TrendingUp,
      details: 'Müşterinin tüm yaşam döngüsü Zaman Tüneli (/dashboard/journey) sayfasında arşivlendi ve ROAS hesabı doğrulandı.',
      capturedData: [
        { key: 'Hesaplanan Net Kar', val: '55.000 TL (Ödeme) - 5.000 TL (Reklam) = 50.000 TL Net Kar' },
        { key: 'ROAS (Reklam Getirisi)', val: '55.000 TL / 5.000 TL = 11x (Harcanan 1 TL reklam için kasaya 11 TL ciro girdi)' },
      ],
    },
  ];

  const teamRoles = [
    {
      role: '1. Call Center & Müşteri Danışmanı Ekibi',
      icon: Users,
      badge: 'Lead & Randevu Girişi',
      badgeColor: 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400',
      actionTitle: 'Müşteri Kaydı & İletişim:',
      actions: [
        'WhatsApp veya Form mailinden gelen müşterinin telefonunu uluslararası formatta (+90532...) girer.',
        'Bitrix24 CRM üzerinde "Randevu Oluşturuldu" ve "Görüşme Bekleniyor" aşamasını günceller.',
        'Müşterinin ülkesini (Türkiye, İngiltere, Almanya) ve başvurduğu hizmet türünü tesciller.',
      ],
    },
    {
      role: '2. Satış & Teklif Ekibi',
      icon: Stethoscope,
      badge: 'Teklif & Hizmet Planı',
      badgeColor: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
      actionTitle: 'Fiyat Teklifi Tanzimi:',
      actions: [
        'Görüşmesi tamamlanan müşteriye teklif sistemi üzerinden hizmet fiyat teklifi sunar.',
        'Teklif tutarını (TL, EUR, GBP) ve onay durumunu (APPROVED / PENDING) sisteme kaydeder.',
        'Verilen teklif potansiyel ciro olarak müşterinin AdSphere Zaman Tüneli\'ne eklenir.',
      ],
    },
    {
      role: '3. Vezne & Muhasebe / Finans Ekibi',
      icon: CreditCard,
      badge: 'Tahsilat & Ödeme Eşleştirme',
      badgeColor: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      actionTitle: 'Kasa & Banka Ödemesi:',
      actions: [
        'Müşteriden alınan ödemeyi (POS, Havale, Nakit) Tahsilatlar (/dashboard/payments) sayfasına işler veya Excel yükler.',
        'Ödeme dekontundaki telefon/e-posta müşteriyle eşleştiği an ödeme otomatik kampanyaya yazılır.',
        'İptal veya iade edilen ödeme varsa durumunu REFUNDED yaparak net kar hesabını günceller.',
      ],
    },
    {
      role: '4. İşletme Yönetimi & Reklam Ajansı',
      icon: TrendingUp,
      badge: 'Strateji & ROAS Kararları',
      badgeColor: 'border-primary/30 bg-primary/10 text-primary',
      actionTitle: 'Bütçe & Kampanya Yönetimi:',
      actions: [
        'Hangi ülkenin (İngiltere vs Almanya) ve hangi hizmetin daha çok net ciro getirdiğini izler.',
        'Harcanan reklam parası ile kasaya giren net parayı kıyaslayarak (Net ROAS) bütçeyi en karlı mecraya kaydırır.',
        'Ay sonunda tek tıkla Otomatik PDF Raporu indirip yönetim kuruluna veya ajansa sunar.',
      ],
    },
  ];

  const operationsFaqList = [
    {
      id: 'cfaq-1',
      q: 'Yurt dışından gelen müşterilerde döviz ödemeleri (EUR / GBP / USD) nasıl takip edilir?',
      a: 'Teklifler ve Tahsilatlar ekranında dövizli ödeme girişleri desteklenmektedir. Ödeme girildiği tarihteki Merkez Bankası efektif kuru üzerinden sistem TL karşılığını hesaplar ve Google Ads harcaması ile aynı para biriminde net ROAS hesaplar.',
    },
    {
      id: 'cfaq-2',
      q: 'Müşteri ilk gelişte kapora (depozito) verip kalanını hizmet sonunda öderse ne olur?',
      a: 'Müşteriden alınan her ödeme (Kapora + Kapanış Ödemesi) parçalı tahsilat olarak müşterinin Zaman Tüneline işlenir. Her iki ödeme tutarı toplanarak toplam net ciro bulunur ve ilk tıklanan reklam kampanyasına ciro olarak eklenir.',
    },
    {
      id: 'cfaq-3',
      q: 'WhatsApp hattından yazan müşterilerin hangi reklamdan geldiğini nasıl anlarız?',
      a: 'Web sitenizdeki WhatsApp butonuna tıklayan müşterinin cihaz çerezindeki gclid veya fbclid kodu tespiti yapılır. Müşteri mesaj attığında telefon numarası WhatsApp Business entegrasyonu ile bu tıklamaya otomatik bağlanır.',
    },
    {
      id: 'cfaq-4',
      q: 'Bitrix24 CRM sisteminde satış temsilcisi müşteri aşamasını değiştirdiğinde AdSphere’de ne değişir?',
      a: 'Bitrix24 webhook entegrasyonu sayesinde temsilcinin CRM\'de müşteriyi "Randevu Verildi" veya "Görüşmede" yapması anlık olarak AdSphere Müşteri Yolculuğu ekranında canlı bir zaman tüneli olayı olarak güncellenir.',
    },
  ];

  const goLiveChecklist = [
    {
      step: '01',
      title: 'İletişim & Form Kanalları Kontrolü (Email Ingestion)',
      desc: 'Web sitenizdeki randevu ve teklif formlarının AdSphere e-posta okuyucusu ile otomatik ayrıştırıldığının doğrulanması.',
      status: 'Tamamlandı',
      statusColor: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30',
    },
    {
      step: '02',
      title: 'Telefon Normalizasyon Testi (E.164 Standardı)',
      desc: 'Müşteri danışmanlarının girdiği tüm telefonların (+90532...) uluslararası formata dönüştüğünün test edilmesi.',
      status: 'Tamamlandı',
      statusColor: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30',
    },
    {
      step: '03',
      title: 'Bitrix24 CRM Webhook Entegrasyonu',
      desc: 'Bitrix24 rehber kişileri ve satış aşamalarının (Deal Stages) AdSphere zaman tüneline canlı akışının kontrolü.',
      status: 'Hazır',
      statusColor: 'bg-sky-500/10 text-sky-600 border-sky-500/30',
    },
    {
      step: '04',
      title: 'Fiyat Teklifi Entegrasyonu',
      desc: 'Hizmet planı tekliflerinin (TL / EUR / GBP) Teklif API senkronizasyonu ile çekilerek teklif tutarının işlenmesi.',
      status: 'Hazır',
      statusColor: 'bg-sky-500/10 text-sky-600 border-sky-500/30',
    },
    {
      step: '05',
      title: 'Banka Tahsilat & POS Veri Girişi Testi',
      desc: 'Banka/POS ödemelerinin Excel yükleme veya Webhook ile kasaya girilerek reklam harcamasına ciro yazılması.',
      status: 'Hazır',
      statusColor: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30',
    },
    {
      step: '06',
      title: 'Eşleştirme Merkezi & Yapay Zeka Testi',
      desc: 'Eşleşmeyen ödemelerin Eşleştirme Merkezi (/dashboard/matching) havuzunda yapay zeka tarafından önerilmesi.',
      status: 'Aktif',
      statusColor: 'bg-purple-500/10 text-purple-600 border-purple-500/30',
    },
  ];

  const faqList = [
    {
      id: 'faq-1',
      q: 'Neden bir müşteri reklam tıklamasıyla eşleşmedi?',
      a: 'Tıklama eşleşmemesi genelde 3 nedenden kaynaklanır: 1) Kullanıcının gizlilik engelleyicisi (AdBlocker) gclid çerezini engellemiştir, 2) Form doldurulurken verilen telefon veya e-posta CRM verisiyle uyuşmuyordur, 3) Reklam tıklaması üzerinden 30 günden fazla zaman geçmiştir. Eşleştirme Merkezi (/dashboard/matching) sayfasından manuel eşleştirme yapabilirsiniz.',
    },
    {
      id: 'faq-2',
      q: 'ROAS oranı neden görünmüyor veya sıfır çıkıyor?',
      a: 'ROAS oranının hesaplanabilmesi için ilgili döneme ait hem doğrulanmış reklam harcamasının hem de tamamlanmış tahsilat verisinin bulunması gerekir. Eğer henüz ödeme girişi yapılmamışsa veya kampanya harcama verisi çekilmemişse ROAS hesaplanamaz.',
    },
    {
      id: 'faq-3',
      q: 'Mükerrer (Çift) kayıt neden oluşur ve nasıl engellenir?',
      a: 'Aynı müşteri farklı bir telefon numarası veya e-posta adresi ile ikinci bir form doldurduğunda geçici olarak ayrı bir Person kaydı oluşabilir. Akıllı Eşleştirme Motoru arkada çalışan algoritması ile isim benzerliği ve çerez takibini çakıştırarak bu kayıtları birleştirme önerisi sunar.',
    },
    {
      id: 'faq-4',
      q: 'Bitrix24 CRM verileri neden senkronize olmadı?',
      a: 'Bitrix24 webhook URL adresinin geçerliliğini ve API yetkilerini Entegrasyonlar (/dashboard/integrations) sayfasından kontrol edin. Ayrıca Bitrix24 sunucusundaki IP kısıtlamalarının AdSphere sunucu IP adresine izin verdiğinden emin olun.',
    },
    {
      id: 'faq-5',
      q: 'Alınan ödeme neden ilgili reklam kampanyasına yazılmadı?',
      a: 'Ödeme kaydı girilirken müşterinin telefon numarası veya e-postası sistemdeki Person kaydıyla tam uyuşmalıdır. Eğer ödeme kaydında iletişim bilgisi eksikse sistem ödemeyi "Bağlanmamış Tahsilat" olarak tutar.',
    },
    {
      id: 'faq-6',
      q: 'E.164 telefon formatı zorunlu mudur?',
      a: 'Evet. Uluslararası eşleştirme standartları gereği tüm telefon numaraları ülke kodu ile başlayan E.164 formatına (+905321234567) otomatik dönüştürülür. Yanlış veya eksik yazılan numaralar normalizer tarafından düzeltilir.',
    },
    {
      id: 'faq-7',
      q: 'gclid veya fbclid çerez süresi ne kadardır?',
      a: 'AdSphere varsayılan olarak tıklama çerezlerini 90 gün boyunca saklar. Müşteri reklama tıkladıktan 90 gün sonra form doldursa dahi ilk tıklama kaynağı korunur.',
    },
    {
      id: 'faq-8',
      q: 'Birden fazla teklif tanzim edildiyse sistem hangisini ciroya dahil eder?',
      a: 'Sistem müşteriye verilen tüm teklifleri takip eder ancak nihai ciro hesabında yalnızca banka/POS kanalıyla "COMPLETED" statüsüne geçen gerçek tahsilat tutarlarını esas alır.',
    },
    {
      id: 'faq-9',
      q: 'Webmail e-posta ayrıştırma hatası nasıl tespit edilir?',
      a: 'Gelen form mailinin yapısı değiştiğinde parser telefon veya e-postayı okuyamayabilir. Bu durumda Servis Logları (/dashboard/sync-history) ekranından başarısız e-posta ayrıştırma kayıtlarını inceleyebilirsiniz.',
    },
    {
      id: 'faq-10',
      q: 'Nakit veya havale ile yapılan offline ödemeler nasıl işlenir?',
      a: 'Offline ödemeleri Tahsilatlar (/dashboard/payments) sayfasındaki CSV Yükleme butonundan Excel olarak sisteme aktarabilir veya REST API uç noktamıza gönderebilirsiniz.',
    },
    {
      id: 'faq-11',
      q: 'Meta Conversions API (CAPI) veri gecikmesi ne kadardır?',
      a: 'Meta CAPI sunucularımız üzerinden anlık (real-time) olarak iletilir. İletim durumu Meta Ads (/dashboard/meta-ads) sayfasında gösterilir.',
    },
    {
      id: 'faq-12',
      q: 'İptal veya iade edilen ödemeler ROAS oranını nasıl etkiler?',
      a: 'Bir ödeme "REFUNDED" veya "CANCELLED" olarak işaretlendiğinde, ilgili tutar net ciro toplamından düşülür ve kampanyanın net ROAS oranı otomatik olarak yeniden hesaplanır.',
    },
    {
      id: 'faq-13',
      q: 'AdSphere hangi ilişkilendirme (attribution) modelini kullanır?',
      a: 'AdSphere varsayılan olarak İlk Temas (First-Touch Attribution) modelini esas alır. Ancak çoklu temas (Multi-Touch) geçmişi Zaman Tünelinde eksiksiz saklanır.',
    },
    {
      id: 'faq-14',
      q: 'Aynı kişi hem Google hem Meta reklamına tıkladıysa ne olur?',
      a: 'Kişinin Zaman Tüneline her iki reklam teması da kronolojik olarak işlenir. Müşterinin toplam yolculuğunda tüm kanalların katkısı gösterilir.',
    },
    {
      id: 'faq-15',
      q: 'API yetkilendirme ve veri güvenliği standartları nelerdir?',
      a: 'Tüm API talepleri TLS 1.3 şifreleme ve OAuth2 / Bearer JWT jetonları ile korunur. Veri tabanı seviyesinde organizasyon izolasyonu (Multi-Tenancy) uygulanmaktadır.',
    },
  ];

  return (
    <DashboardShell>
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 15mm 12mm 15mm;
          }
          body, html {
            background: #ffffff !important;
            color: #000000 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          header, nav, sidebar, .no-print, button, [role="navigation"], .dashboard-sidebar {
            display: none !important;
          }
          div[class*="transition-[padding]"] {
            padding-left: 0 !important;
            padding-right: 0 !important;
          }
          main, section, div {
            max-width: 100% !important;
          }
          section {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            margin-bottom: 20px !important;
          }
          .rounded-xl, .rounded-2xl, div[class*="border"] {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          table, tr, td, th {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>
      <PageShell fullWidth>
        {/* HERO HERO COMMAND CENTER BANNER */}
        <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-sky-500/10 p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="space-y-3 max-w-3xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold text-primary backdrop-blur-md shadow-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                  AdSphere Enterprise v2.4
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Hizmet İşletmeleri İçin Hazır
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={handlePrint}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-black text-primary-foreground shadow-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer no-print"
                >
                  <Printer className="h-4 w-4" />
                  PDF Olarak İndir / Yazdır
                </button>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Reklam tıklamasından müşterinin satın alıp banka ödemesi yapmasına ve net ROAS hesabına kadarki tüm dijital & finansal yolculuğu tek ekranda yönetin.
              </p>
            </div>

            {/* Quick Live KPI Callout Box */}
            <div className="grid grid-cols-2 gap-3 shrink-0">
              <div className="rounded-xl border border-border/80 bg-background/80 p-3 text-center space-y-1 shadow-sm backdrop-blur-md">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Veri Doğruluğu</span>
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">%100 Kesin</span>
              </div>
              <div className="rounded-xl border border-border/80 bg-background/80 p-3 text-center space-y-1 shadow-sm backdrop-blur-md">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Sistem Katmanı</span>
                <span className="text-lg font-black text-primary">9 Katmanlı</span>
              </div>
            </div>
          </div>

          {/* Feature Badge Strip */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-border/40">
            {[
              { label: 'Kimlik Grafiği (Identity Graph)', color: 'border-primary/30 bg-primary/10 text-primary' },
              { label: 'Akıllı Eşleştirme Motoru', color: 'border-sky-500/30 bg-sky-500/10 text-sky-500' },
              { label: 'Bitrix24 CRM Entegrasyonu', color: 'border-blue-600/30 bg-blue-600/10 text-blue-600' },
              { label: 'Fiyat Teklifleri', color: 'border-amber-500/30 bg-amber-500/10 text-amber-500' },
              { label: 'Net Ciro & ROAS Doğrulama', color: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500' },
            ].map((pill, i) => (
              <span key={i} className={`inline-flex items-center rounded-lg border px-3 py-1 text-xs font-bold ${pill.color} shadow-sm`}>
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                {pill.label}
              </span>
            ))}
          </div>
        </section>

        {/* VISUAL INTERACTIVE TABLE OF CONTENTS GRID */}
        <section className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              İçindekiler Dizini & Hızlı Erişim Haritası
            </h2>
            <span className="text-xs font-bold text-muted-foreground">20 Temel Bölüm</span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5 text-xs">
            {tocItems.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="group flex items-center gap-2.5 rounded-xl border border-border/80 bg-card p-3 font-semibold text-foreground hover:border-primary/60 hover:bg-muted/50 transition-all shadow-sm hover:shadow-md hover:scale-[1.01]"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className="truncate text-xs">{item.label}</span>
                </a>
              );
            })}
          </div>
        </section>

        {/* SECTION 1: SİSTEM HAKKINDA */}
        <section id="sec-1" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              01
            </div>
            <h2 className="text-xl font-black text-foreground">1. Sistem Hakkında ve Genel Amacı</h2>
          </div>
          <Card className="border border-border/80 bg-card p-6 space-y-4 shadow-xl relative overflow-hidden">
            <div className="grid gap-4 sm:grid-cols-2 text-xs sm:text-sm">
              <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-4">
                <span className="font-bold text-primary flex items-center gap-1.5 text-xs uppercase tracking-wider">
                  <Target className="h-4 w-4" />
                  Platformun Temel Görevi
                </span>
                <p className="text-muted-foreground leading-relaxed">
                  AdSphere Enterprise; Google Ads ve Meta Ads harcamalarını, web formu ve WhatsApp başvurularını, Bitrix24 CRM kayıtlarını, teklif sistemindeki hizmet fiyatlarını ve banka tahsilatlarını tek bir çatı altında birleştirir.
                </p>
              </div>
              <div className="space-y-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 text-xs uppercase tracking-wider">
                  <TrendingUp className="h-4 w-4" />
                  Gerçek Finansal ROAS Odaklı
                </span>
                <p className="text-muted-foreground leading-relaxed">
                  Yalnızca tıklama veya form sayısını değil; kasaya giren <strong>gerçek net parayı ve net karı</strong> müşteri bazlı kronolojik zaman tüneli ile doğrular.
                </p>
              </div>
            </div>
          </Card>
        </section>

        {/* SECTION 2: DASHBOARD HARİTASI */}
        <section id="sec-2" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              02
            </div>
            <h2 className="text-xl font-black text-foreground">2. Visual Dashboard Haritası & Sayfalar</h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {dashboardMap.map((item, i) => {
              const Icon = item.icon;
              return (
                <Link
                  key={i}
                  href={item.route}
                  className="group flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 space-y-3 shadow-card hover:border-primary/50 hover:shadow-lg hover:scale-[1.01] transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-xl border ${item.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                    <h3 className="font-bold text-sm text-foreground">{item.name}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                  </div>
                  <div className="pt-2 border-t border-border/40">
                    <code className="text-[10px] font-mono bg-muted px-2 py-0.5 rounded text-muted-foreground">{item.route}</code>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* SECTION 3: VERİ AKIŞI DİYAGRAMI */}
        <section id="sec-3" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              03
            </div>
            <h2 className="text-xl font-black text-foreground">3. Veri Akış Mimarisi Diyagramı (Data Flow Grid)</h2>
          </div>
          <Card className="border border-border/80 bg-card p-5 shadow-xl">
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
              {dataFlowSteps.map((step, index) => (
                <div key={index} className="relative flex flex-col justify-between rounded-xl border border-border bg-muted/20 p-3 space-y-2 hover:bg-card transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-black text-primary">ADIM {step.step}</span>
                    {index < dataFlowSteps.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground hidden lg:block" />}
                  </div>
                  <h4 className="font-bold text-foreground text-xs">{step.title}</h4>
                  <p className="text-[11px] text-muted-foreground leading-tight">{step.desc}</p>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* SECTION 4: KIMLIK GRAFIGI */}
        <section id="sec-4" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              04
            </div>
            <h2 className="text-xl font-black text-foreground">4. Kimlik Grafiği (Identity Graph Mimarisi)</h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <Card className="border border-border/80 bg-card p-4 space-y-2 shadow-card hover:border-primary/40 transition-all">
              <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">Tekil Varlık Anahtarı</span>
              <h3 className="font-bold text-foreground text-sm">PersonID (Tekil Kimlik)</h3>
              <p className="text-muted-foreground leading-relaxed">
                Sistemdeki her gerçek müşteriyi temsil eden benzersiz tekil müşteri varlık anahtarıdır. Tüm temaslar PersonID altında toplanır.
              </p>
            </Card>
            <Card className="border border-border/80 bg-card p-4 space-y-2 shadow-card hover:border-primary/40 transition-all">
              <span className="text-[10px] font-bold text-sky-500 uppercase tracking-wider block">Bağlantı Katmanı</span>
              <h3 className="font-bold text-foreground text-sm">IdentityLink (Kimlik Bağı)</h3>
              <p className="text-muted-foreground leading-relaxed">
                PersonID ile harici sistem kimlikleri (Bitrix24 Müşteri Numarası, E-posta, Telefon, gclid) arasındaki bağlantı bağlarıdır.
              </p>
            </Card>
            <Card className="border border-border/80 bg-card p-4 space-y-2 shadow-card hover:border-primary/40 transition-all">
              <span className="text-[10px] font-bold text-purple-500 uppercase tracking-wider block">Veritabanı Veri Tipi</span>
              <h3 className="font-bold text-foreground text-sm">IdentityType (Kimlik Tipi)</h3>
              <p className="text-muted-foreground leading-relaxed">
                Kimlik veri türünü belirten veritabanı enum tipidir (PHONE_E164, EMAIL, BITRIX24_CONTACT_ID, GCLID, FBCLID).
              </p>
            </Card>
            <Card className="border border-border/80 bg-card p-4 space-y-2 shadow-card sm:col-span-3 hover:border-primary/40 transition-all">
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider block">Mükerrer Kayıt Temizleme (Deduplication)</span>
              <h3 className="font-bold text-foreground text-sm">Çift Kayıtları Otomatik Birleştirme Engine</h3>
              <p className="text-muted-foreground leading-relaxed">
                Telefon numaraları E.164 formatında (+90532...), e-postalar ise küçük harf standartında normalize edilir. Aynı iletişim bilgisine sahip yeni form başvuruları mükerrer kayıt oluşturmak yerine var olan müşterinin tünel geçmişine eklenir.
              </p>
            </Card>
          </div>
        </section>

        {/* SECTION 5: SMART MATCHING ENGINE */}
        <section id="sec-5" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              05
            </div>
            <h2 className="text-xl font-black text-foreground">5. Akıllı Eşleştirme Motoru (Smart Matching Engine)</h2>
          </div>
          <Card className="border border-border/80 bg-card p-0 shadow-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/60 text-muted-foreground font-bold uppercase tracking-wider border-b border-border">
                  <tr>
                    <th className="p-3.5">Sinyal Türü</th>
                    <th className="p-3.5 text-center">Güven Skoru</th>
                    <th className="p-3.5">Eşleşme Tipi</th>
                    <th className="p-3.5">Açıklama</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-foreground">
                  {confidenceScores.map((row, i) => (
                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3.5 font-bold text-foreground">{row.signal}</td>
                      <td className="p-3.5 text-center">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-black ${row.badge}`}>
                          {row.confidence}
                        </span>
                      </td>
                      <td className="p-3.5 font-medium text-muted-foreground">{row.type}</td>
                      <td className="p-3.5 text-muted-foreground">{row.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        {/* SECTION 6: MÜŞTERİ YOLCULUĞU */}
        <section id="sec-6" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              06
            </div>
            <h2 className="text-xl font-black text-foreground">6. Müşteri Yolculuğu Mekanizması</h2>
          </div>
          <Card className="border border-border/80 bg-card p-6 space-y-3 shadow-xl text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <p>
              Müşteri Yolculuğu modülü, tekil müşteri kimliğine (PersonID) bağlı olan tüm pazarlama, satış ve finansal olayları kronolojik sıra ile kayıt altına alır. Her olay bir zaman damgası (timestamp), kaynak sistem (source), olay türü ve finansal değer (TL) içerir.
            </p>
            <p>
              Bu sayede ilk reklama tıklama anından 6 ay sonra gerçekleşen son ödemeye kadar tüm temas noktaları eksiksiz izlenebilir.
            </p>
          </Card>
        </section>

        {/* SECTION 7: DASHBOARD MODÜLLERİ */}
        <section id="sec-7" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              07
            </div>
            <h2 className="text-xl font-black text-foreground">7. Dashboard Modülleri Kırılımı</h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-3 text-xs">
            <Card className="border border-border/80 bg-card p-5 space-y-2 shadow-card">
              <h3 className="font-bold text-foreground text-sm">Genel Bakış Modülü</h3>
              <p className="text-muted-foreground leading-relaxed">Toplam harcama, toplam ciro, net ROAS ve günlük tıklama trend grafikleri.</p>
            </Card>
            <Card className="border border-border/80 bg-card p-5 space-y-2 shadow-card">
              <h3 className="font-bold text-foreground text-sm">Google & Meta Ads Modülü</h3>
              <p className="text-muted-foreground leading-relaxed">Kampanya bazlı harcama, tıklama maliyeti (CPC) ve dönüşüm oranları.</p>
            </Card>
            <Card className="border border-border/80 bg-card p-5 space-y-2 shadow-card">
              <h3 className="font-bold text-foreground text-sm">Ciro & ROAS Modülü</h3>
              <p className="text-muted-foreground leading-relaxed">Verilen teklifler vs. gerçekleşen banka tahsilatlarının net kar hesabı.</p>
            </Card>
          </div>
        </section>

        {/* SECTION 8: KPI SÖZLÜĞÜ */}
        <section id="sec-8" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              08
            </div>
            <h2 className="text-xl font-black text-foreground">8. KPI Terimleri & Formül Kartları Sözlüğü</h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            {kpiDictionary.map((kpi, i) => (
              <Card key={i} className={`border border-border/80 bg-card p-4 space-y-2 shadow-card border-l-4 ${kpi.color}`}>
                <span className="font-bold text-foreground text-xs block">{kpi.title}</span>
                <div className="rounded bg-muted/60 px-2 py-1 font-mono text-[10px] text-primary font-bold">
                  {kpi.formula}
                </div>
                <p className="text-muted-foreground leading-relaxed">{kpi.desc}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* SECTION 9: ENTEGRASYONLAR */}
        <section id="sec-9" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              09
            </div>
            <h2 className="text-xl font-black text-foreground">9. Entegrasyon Dizin Haritası</h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            {integrations.map((item, i) => {
              const Icon = item.icon;
              return (
                <Card key={i} className="border border-border/80 bg-card p-4 space-y-2 shadow-card hover:border-primary/40 transition-all">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-[10px] font-bold text-primary uppercase">{item.type}</span>
                  </div>
                  <h3 className="font-bold text-foreground text-xs">{item.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{item.desc}</p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* SECTION 10: SİSTEM MİMARİSİ */}
        <section id="sec-10" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              10
            </div>
            <h2 className="text-xl font-black text-foreground">10. Sistem Mimarisi (Katmanlı Yapı)</h2>
          </div>
          <div className="space-y-2.5 text-xs">
            {architectureLayers.map((layer, i) => (
              <div key={i} className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 shadow-card hover:border-primary/40 transition-all">
                <span className="inline-flex shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 font-mono text-xs font-black text-primary whitespace-nowrap">
                  Katman {String(i + 1).padStart(2, '0')} ({layer.code})
                </span>
                <div className="space-y-0.5 min-w-0 flex-1">
                  <h4 className="font-bold text-foreground text-xs">{layer.layer}</h4>
                  <p className="text-muted-foreground text-xs leading-relaxed">{layer.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 11: API AKIŞLARI */}
        <section id="sec-11" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              11
            </div>
            <h2 className="text-xl font-black text-foreground">11. API Akışları ve Webhook Örnekleri</h2>
          </div>
          <Card className="border border-border/80 bg-card p-5 shadow-xl space-y-3">
            <span className="text-xs font-bold text-foreground block">Tekil Ödeme Ingestion Webhook (POST /api/v1/payments/single)</span>
            <pre className="rounded-xl bg-muted p-4 text-[11px] font-mono text-foreground overflow-x-auto border border-border">
{`curl -X POST "http://localhost:4000/api/v1/payments/single" \\
  -H "Authorization: Bearer <JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "externalPaymentId": "pay_99812",
    "contactName": "Ahmet Yilmaz",
    "phone": "+905321234567",
    "email": "ahmet@gmail.com",
    "amount": 55000,
    "currency": "TRY",
    "status": "COMPLETED"
  }'`}
            </pre>
          </Card>
        </section>

        {/* SECTION 12: AI ÖZELLİKLERİ */}
        <section id="sec-12" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              12
            </div>
            <h2 className="text-xl font-black text-foreground">12. Yapay Zeka Özellikleri ve Modeller</h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {aiFeatures.map((item, i) => (
              <Card key={i} className="border border-border/80 bg-card p-4 space-y-1.5 shadow-card">
                <h3 className="font-bold text-foreground text-xs flex items-center gap-1.5">
                  <Bot className="h-4 w-4 text-primary" />
                  {item.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">{item.desc}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* SECTION 13: KULLANIM MODLARI */}
        <section id="sec-13" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              13
            </div>
            <h2 className="text-xl font-black text-foreground">13. Kullanım Görünümleri (Çalışma Perspektifleri)</h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {usageModes.map((item, i) => (
              <Card key={i} className={`border bg-gradient-to-br p-4 space-y-2 shadow-card ${item.color}`}>
                <span className="text-[10px] font-bold text-primary uppercase block">{item.role}</span>
                <h3 className="font-bold text-foreground text-sm">{item.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{item.desc}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* SECTION 14: GERÇEK SENARYO */}
        <section id="sec-14" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              14
            </div>
            <h2 className="text-xl font-black text-foreground">14. Gerçek Hayat Örnek Senaryo Zaman Çizelgesi</h2>
          </div>
          <Card className="border border-border/80 bg-card p-6 shadow-xl">
            <div className="relative border-l-2 border-primary/40 pl-5 space-y-5 text-xs">
              {caseTimeline.map((item, i) => (
                <div key={i} className="relative space-y-1">
                  <div className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-primary ring-4 ring-background" />
                  <span className="font-mono text-[11px] font-bold text-primary block">{item.time}</span>
                  <h4 className="font-bold text-foreground text-xs">{item.title}</h4>
                  <p className="text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* SECTION 15: SIK SORULAN SORULAR */}
        <section id="sec-15" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              15
            </div>
            <h2 className="text-xl font-black text-foreground">15. Sık Sorulan Sorular (SSS)</h2>
          </div>

          <div className="space-y-2 text-xs">
            {faqList.map((item) => {
              const isOpen = activeFaq === item.id;
              return (
                <Card key={item.id} className="border border-border/80 bg-card shadow-sm">
                  <CardHeader
                    onClick={() => toggleFaq(item.id)}
                    className="flex flex-row items-center justify-between p-4 cursor-pointer hover:bg-muted/30 select-none"
                  >
                    <span className="font-bold text-foreground text-xs">{item.q}</span>
                    {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
                  </CardHeader>
                  {isOpen && (
                    <CardContent className="px-4 pb-4 pt-0 border-t border-border/50 text-muted-foreground leading-relaxed">
                      {item.a}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        </section>

        {/* SECTION 16: KARTLI MÜŞTERİ AKIŞI */}
        <section id="sec-16" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              16
            </div>
            <h2 className="text-xl font-black text-foreground">16. Örnek Müşteri Akış Kartları (Canlı Müşteri Senaryosu)</h2>
          </div>

          <Card className="border border-border/80 bg-card p-6 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
              <div>
                <h3 className="font-extrabold text-sm text-foreground">Örnek Müşteri Vaka Analizi — "Ahmet Yılmaz (Hizmet Paketi)"</h3>
                <p className="text-xs text-muted-foreground">0. Saniyedeki tıklamadan 15 gün sonraki net kara kadarki 6 kartlı akış</p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 font-bold text-primary">Reklam Bütçesi: 5.000 TL</span>
                <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-bold text-emerald-600 dark:text-emerald-400">Tahsilat: 55.000 TL</span>
                <span className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-bold text-sky-600 dark:text-sky-400">ROAS: 11x</span>
              </div>
            </div>

            {/* 6 Step Cards Grid */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {customerCardsFlow.map((card, index) => {
                const Icon = card.icon;
                return (
                  <div
                    key={index}
                    className="relative flex flex-col justify-between rounded-xl border border-border bg-muted/20 p-4 space-y-3 hover:border-primary/40 hover:bg-card hover:scale-[1.01] transition-all shadow-sm"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                          ADIM {card.step} — {card.time}
                        </span>
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold ${card.badgeColor}`}>
                          {card.badge}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <h4 className="font-bold text-xs text-foreground">{card.title}</h4>
                      </div>

                      <p className="text-xs text-muted-foreground leading-relaxed">{card.details}</p>

                      {/* Captured Data Tags */}
                      <div className="space-y-1 pt-1">
                        {card.capturedData.map((d, di) => (
                          <div key={di} className="flex justify-between items-center text-[10px] bg-background/80 rounded px-2 py-1 border border-border/50">
                            <span className="text-muted-foreground font-medium">{d.key}:</span>
                            <code className="font-bold text-foreground">{d.val}</code>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border/40 flex justify-between items-center text-[10px] font-semibold text-muted-foreground">
                      <span>Adım {index + 1} / 6</span>
                      {index < 5 ? <ArrowRight className="h-3.5 w-3.5 text-primary" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </section>

        {/* SECTION 17: MÜŞTERİ EŞLEŞTİRME KARAR AĞACI ŞEMASI */}
        <section id="sec-17" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              17
            </div>
            <h2 className="text-xl font-black text-foreground">17. Müşteri Eşleştirme Karar Ağacı Şeması (Matching Engine Architecture)</h2>
          </div>

          <Card className="border border-border/80 bg-card p-6 shadow-xl space-y-6">
            <div className="border-b border-border/60 pb-3">
              <h3 className="font-extrabold text-sm text-foreground">Nasıl Eşleniyor? Nasıl Eşlenmiyor? Eşleşmeyen Müşteriye Ne Olur?</h3>
              <p className="text-xs text-muted-foreground">Veri girişi anından manuel eşleştirme havuzuna kadar tüm karar yolları</p>
            </div>

            {/* Decision Tree 3 Columns */}
            <div className="grid gap-4 md:grid-cols-3 text-xs">
              {/* Column 1: Otomatik Tam Eşleşme */}
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-4 flex flex-col justify-between shadow-sm">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">YOL A</span>
                    <span className="rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                      %95 - %100 Eşleşme
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Otomatik Tam Eşleşme
                  </h4>
                  <p className="text-muted-foreground leading-relaxed">
                    Telefon (E.164), E-posta, gclid veya Bitrix Contact ID sinyallerinden en az biri %100 uyuşursa sistem 1 saniyede otomatik bağlar.
                  </p>
                </div>
                <div className="rounded-xl bg-card p-3 border border-emerald-500/20 space-y-1 text-[11px]">
                  <span className="font-bold text-foreground block">Sonuç & Aksiyon:</span>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
                    <li>Kişi PersonID'ye kilitlenir.</li>
                    <li>Zaman tüneline anında yazılır.</li>
                    <li>Reklama ciro/ROAS olarak işlenir.</li>
                  </ul>
                </div>
              </div>

              {/* Column 2: Neden Eşleşemez? */}
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-4 flex flex-col justify-between shadow-sm">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase text-amber-600 dark:text-amber-400 tracking-wider">NEDENLER</span>
                    <span className="rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 text-[9px] font-bold text-amber-600 dark:text-amber-400">
                      Eşleşmeme Sebepleri
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    Neden Eşleşemez?
                  </h4>
                  <p className="text-muted-foreground leading-relaxed">
                    Kullanıcının gizlilik engelleyici (AdBlocker) kullanması, form doldururken farklı telefon yazması veya banka dekontunda ad yazmaması.
                  </p>
                </div>
                <div className="rounded-xl bg-card p-3 border border-amber-500/20 space-y-1 text-[11px]">
                  <span className="font-bold text-foreground block">Meydana Gelen Durum:</span>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
                    <li>Reklam tıklama çerezi engellenmiş.</li>
                    <li>Dekontta sadece hesap no var.</li>
                    <li>Telefon formatı hatalı verilmiş.</li>
                  </ul>
                </div>
              </div>

              {/* Column 3: Eşleşmeyen Müşteriye Ne Olur? */}
              <div className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-5 space-y-4 flex flex-col justify-between shadow-sm">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase text-sky-600 dark:text-sky-400 tracking-wider">YOL B</span>
                    <span className="rounded-full bg-sky-500/10 border border-sky-500/30 px-2.5 py-0.5 text-[9px] font-bold text-sky-600 dark:text-sky-400">
                      Manuel Havuz
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                    <HelpCircle className="h-4 w-4 text-sky-500" />
                    Eşleşmeyen Müşteriye Ne Olur?
                  </h4>
                  <p className="text-muted-foreground leading-relaxed">
                    Veri ASLA KAYBOLMAZ! <strong>Eşleştirme Merkezi (/dashboard/matching)</strong> havuzuna düşer. Yapay zeka eşleştirme tavsiyesi verir.
                  </p>
                </div>
                <div className="rounded-xl bg-card p-3 border border-sky-500/20 space-y-1 text-[11px]">
                  <span className="font-bold text-foreground block">Çözüm & Manuel Aksiyon:</span>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
                    <li>Yapay Zeka: %94 İsim benzerliği!</li>
                    <li>Kullanıcı tek tıkla bağlar.</li>
                    <li>Ciro geçmişe dönük hesaba katılır.</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Bottom Callout Link to Matching Center */}
            <div className="rounded-xl border border-border bg-muted/40 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="font-bold text-foreground block">Bağlanmamış Tahsilat veya Müşterileriniz Var mı?</span>
                <p className="text-muted-foreground">Eşleştirme Merkezi ekranına giderek yapay zekanın önerdiği müşteri eşleşmelerini tek tıkla onaylayabilirsiniz.</p>
              </div>
              <Link
                href="/dashboard/matching"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-primary px-4 font-bold text-primary-foreground shadow-sm transition-all hover:opacity-90 whitespace-nowrap"
              >
                Eşleştirme Merkezine Git
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </div>
          </Card>
        </section>

        {/* SECTION 18: KLİNİK DEPARTMANLARI ROL MATRİSİ */}
        <section id="sec-18" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              18
            </div>
            <h2 className="text-xl font-black text-foreground">18. İşletme Ekibi & Departmanlar Operasyonel Rol Matrisi</h2>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 text-xs">
            {teamRoles.map((item, i) => {
              const Icon = item.icon;
              return (
                <Card key={i} className="border border-border/80 bg-card p-5 space-y-3 shadow-card flex flex-col justify-between hover:border-primary/40 transition-all">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" />
                        </div>
                        <h3 className="font-bold text-sm text-foreground">{item.role}</h3>
                      </div>
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[9px] font-bold ${item.badgeColor}`}>
                        {item.badge}
                      </span>
                    </div>

                    <span className="font-bold text-foreground block text-[11px] pt-1">{item.actionTitle}</span>
                    <ul className="space-y-1.5 text-muted-foreground list-disc pl-4 leading-relaxed">
                      {item.actions.map((act, ai) => (
                        <li key={ai}>{act}</li>
                      ))}
                    </ul>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* SECTION 19: SAĞLIK TURİZMİ & KLİNİK SSS */}
        <section id="sec-19" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              19
            </div>
            <h2 className="text-xl font-black text-foreground">19. İşletme Operasyon Sık Sorulan Sorular</h2>
          </div>

          <div className="space-y-2.5 text-xs">
            {operationsFaqList.map((item) => (
              <Card key={item.id} className="border border-border/80 bg-card p-4 space-y-2 shadow-sm">
                <span className="font-bold text-foreground text-xs block">{item.q}</span>
                <p className="text-muted-foreground leading-relaxed">{item.a}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* SECTION 20: KLİNİK CANLIYA ALMA LİSTESİ */}
        <section id="sec-20" className="space-y-4 pt-8 scroll-mt-20 border-t border-border/60 pb-16">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
              20
            </div>
            <h2 className="text-xl font-black text-foreground">20. İşletme Canlıya Alma ve Entegrasyon Kontrol Listesi (Go-Live Checklist)</h2>
          </div>

          <Card className="border border-border/80 bg-card p-6 shadow-xl space-y-4">
            <div className="border-b border-border/60 pb-3">
              <h3 className="font-extrabold text-sm text-foreground">İşletme Ekibi & Sistem Entegrasyon Canlıya Geçiş Onay Listesi</h3>
              <p className="text-xs text-muted-foreground">İşletme kurulumunda tüm departmanların tamamlaması gereken 6 kritik adım</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {goLiveChecklist.map((item, i) => (
                <div key={i} className="flex flex-col justify-between rounded-xl border border-border bg-muted/20 p-4 space-y-2 hover:border-primary/40 hover:bg-card transition-all shadow-sm">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-black text-primary">KONTROL {item.step}</span>
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold ${item.statusColor}`}>
                        {item.status}
                      </span>
                    </div>
                    <h4 className="font-bold text-xs text-foreground">{item.title}</h4>
                    <p className="text-muted-foreground text-[11px] leading-relaxed">{item.desc}</p>
                  </div>
                  <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      Doğrulandı
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </section>
      </PageShell>
    </DashboardShell>
  );
}
