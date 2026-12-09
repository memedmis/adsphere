# Frontend — Yazılım Dilleri ve Teknolojiler

**Konum:** `apps/web`  
**Port (dev):** `3000`

## Ana yazılım dilleri

| Dil | Sürüm | Kullanım |
|-----|-------|----------|
| **TypeScript** | 5.8 | Mantık, hook’lar, lib (`src/**/*.ts`) |
| **TSX** | 5.8 | React bileşenleri ve sayfalar (`src/**/*.tsx`) |
| **CSS** | — | Global stiller (`src/app/globals.css`) |

## Stil ve markup

| Tür | Teknoloji | Konum |
|-----|-----------|-------|
| Utility-first CSS | TailwindCSS 3 | `tailwind.config.ts`, bileşen `className` |
| PostCSS | autoprefixer | `postcss.config.mjs` |
| Tema | next-themes | Karanlık / aydınlık mod |

## Framework ve kütüphaneler

| Alan | Teknoloji |
|------|-----------|
| Framework | Next.js 15 (App Router) |
| UI kütüphanesi | React 19 |
| Veri fetching | TanStack Query 5 |
| Tablolar | TanStack Table 8 |
| Grafikler | ApexCharts + react-apexcharts |
| İkonlar | lucide-react |
| Animasyon | Framer Motion |
| Doğrulama (client) | Zod ( `@adsphere/shared` üzerinden ) |
| Gerçek zamanlı | socket.io-client |
| i18n | Özel hook (`useTranslation`) — TR / EN |

## Derleme ve çalıştırma

```bash
pnpm --filter @adsphere/web dev      # next dev --turbo --port 3000
pnpm --filter @adsphere/web build    # next build → .next/
pnpm --filter @adsphere/web typecheck
```

## Yapılandırma dosyaları

- `tsconfig.json` — TypeScript (strict, path aliases `@/*`)
- `next.config.ts` — Next.js
- `tailwind.config.ts` — Tailwind tema token’ları
- `eslint.config.mjs` — ESLint + eslint-config-next

## Klasör yapısı

```
src/
  app/           Next.js App Router sayfaları (.tsx)
  components/    UI ve dashboard bileşenleri (.tsx)
  hooks/         React hook’ları (.ts)
  lib/           API client, i18n, yardımcılar (.ts)
```

## API iletişimi

Frontend, backend’e `src/lib/api.ts` üzerinden HTTP istekleri atar. Base URL ortam değişkeniyle (`NEXT_PUBLIC_API_URL`) yapılandırılır.
