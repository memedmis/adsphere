# Shared — Ortak Yazılım Dili ve Paket

**Konum:** `packages/shared`  
**Paket adı:** `@adsphere/shared`

## Ana yazılım dili

| Dil | Sürüm | Kullanım |
|-----|-------|----------|
| **TypeScript** | 5.8 | Tipler, sabitler, Zod şemaları |

## Dosyalar

| Dosya | İçerik |
|-------|--------|
| `src/types.ts` | Paylaşılan TypeScript tipleri |
| `src/constants.ts` | Sabitler (API yolları, limitler vb.) |
| `src/schemas.ts` | Zod doğrulama şemaları |
| `src/index.ts` | Public export |

## Tüketiciler

- `@adsphere/api` — backend DTO / doğrulama uyumu
- `@adsphere/web` — frontend tip güvenliği

## Derleme

```bash
pnpm --filter @adsphere/shared build    # tsc → dist/
pnpm --filter @adsphere/shared typecheck
```

Workspace bağımlılığı: `"@adsphere/shared": "workspace:*"`
