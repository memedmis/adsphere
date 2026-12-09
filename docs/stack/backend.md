# Backend — Yazılım Dilleri ve Teknolojiler

**Konum:** `apps/api`  
**Port (dev):** `4000`

## Ana yazılım dili

| Dil | Sürüm | Kullanım |
|-----|-------|----------|
| **TypeScript** | 5.8 | Tüm API kaynak kodu (`src/**/*.ts`) |

## Ek dosya türleri

| Tür | Uzantı | Konum | Açıklama |
|-----|--------|-------|----------|
| Prisma şema | `.prisma` | `prisma/` | Veritabanı modeli ve ORM |
| SQL migration | `.sql` | `prisma/migrations/` | Prisma migrate dosyaları |
| Ops scriptleri | `.mjs` | `scripts/` | Node ESM bakım scriptleri (backfill, prod schema) |
| Seed | `.ts` | `prisma/seed.ts` | Geliştirme verisi |
| Test | `.ts` | `src/**/*.spec.ts` | Jest birim testleri |

## Framework ve kütüphaneler

| Alan | Teknoloji |
|------|-----------|
| HTTP API | NestJS 11 |
| ORM | Prisma 6 |
| Veritabanı (dev) | SQLite |
| Veritabanı (prod) | PostgreSQL |
| Kuyruk | BullMQ + Redis (ioredis) |
| Kimlik doğrulama | JWT, Passport, bcrypt |
| Doğrulama | class-validator, class-transformer |
| API dokümantasyonu | Swagger (`@nestjs/swagger`) |
| Gerçek zamanlı | Socket.IO |
| Zamanlanmış işler | `@nestjs/schedule` |

## Derleme ve çalıştırma

```bash
pnpm --filter @adsphere/api dev      # nest start --watch
pnpm --filter @adsphere/api build    # nest build → dist/
pnpm --filter @adsphere/api typecheck
pnpm --filter @adsphere/api test
```

## Yapılandırma dosyaları

- `tsconfig.json` — TypeScript derleyici ayarları
- `nest-cli.json` — NestJS CLI
- `eslint.config.mjs` — ESLint (TypeScript)
- `jest.config.js` — Test runner
- `.env` — Ortam değişkenleri (git’e eklenmez)

## Mimari not

Backend **Clean Architecture** ve **Repository Pattern** kullanır. Modüller `src/modules/` altında; altyapı `src/infrastructure/` altında gruplanır.
