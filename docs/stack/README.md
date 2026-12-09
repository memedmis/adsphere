# AdSphere — Yazılım Dilleri ve Teknoloji Katmanları

Bu klasör, projede kullanılan **yazılım dillerini** ve ilgili teknolojileri katman katman ayırır.

| Dosya | Katman | Konum |
|-------|--------|--------|
| [backend.md](./backend.md) | API / sunucu | `apps/api` |
| [frontend.md](./frontend.md) | Web arayüzü | `apps/web` |
| [shared.md](./shared.md) | Ortak tipler ve şemalar | `packages/shared` |
| [deploy.md](./deploy.md) | Sunucu kurulumu ve işletim | `deploy/` |

## Özet

| Katman | Ana yazılım dili | Çalışma ortamı |
|--------|------------------|----------------|
| Backend | **TypeScript** | Node.js ≥ 20 |
| Frontend | **TypeScript** + **TSX** | Tarayıcı / Node (Next.js build) |
| Shared | **TypeScript** | Derlenmiş JS (workspace paketi) |
| Deploy | **Bash**, **Nginx config**, **CommonJS** | Linux (Ubuntu) |

Tüm uygulama kodu TypeScript ailesindedir; backend ve frontend ayrı `tsconfig.json` dosyalarıyla yapılandırılır.
