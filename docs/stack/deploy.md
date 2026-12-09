# Deploy — Yazılım Dilleri ve İşletim

**Konum:** `deploy/`

Bu katman uygulama kodu değil; sunucu kurulumu ve süreç yönetimidir.

## Kullanılan diller / formatlar

| Tür | Uzantı | Konum | Açıklama |
|-----|--------|-------|----------|
| **Bash** | `.sh` | `deploy/scripts/` | Kurulum, yedekleme, sağlık kontrolü |
| **Nginx config** | `.conf` | `deploy/nginx/` | Reverse proxy |
| **CommonJS** | `.cjs` | `deploy/ecosystem.config.cjs` | PM2 process tanımı |

## Çalışma ortamı

| Bileşen | Teknoloji |
|---------|-----------|
| İşletim sistemi | Ubuntu Server |
| Runtime | Node.js LTS (≥ 20) |
| Process manager | PM2 |
| Reverse proxy | Nginx |
| Veritabanı (prod) | PostgreSQL |
| Kuyruk / cache | Redis |

## Uygulama katmanları (deploy sırasında)

Deploy edilen asıl kod **TypeScript** ile yazılmıştır; sunucuda derlenmiş hâli çalışır:

- `apps/api/dist/` — NestJS build çıktısı
- `apps/web/.next/` — Next.js production build

Detaylar için: [backend.md](./backend.md), [frontend.md](./frontend.md)
