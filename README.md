# comprasbtc

Marketplace P2P donde se cruzan personas que quieren **adquirir BTC** pagando con
dinero fiat, con personas que **tienen BTC y quieren un producto real**. La
plataforma coordina el escrow y libera el BTC cuando la contraparte confirma la
recepción (o pasa el timeout de auto-release).

**Prototipo con BTC simulado.** Los saldos viven en la base de datos, no en la
blockchain. La lógica de escrow está encapsulada en `lib/escrow.ts` para poder
reemplazar el backend simulado por uno real (custodial, multisig o Lightning
HODL) sin reescribir el resto.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind v4
- PostgreSQL en [Neon](https://neon.tech) via Prisma 6
- Auth.js v5 (Credentials + JWT)
- Vitest (tests de escrow, pricing, tracking)

## Setup

```bash
cp .env.example .env
# editar DATABASE_URL con tu connection string de Neon
npm install
npm run db:migrate    # aplica migraciones y genera el cliente Prisma
npm run db:seed       # crea bob/alice/admin con password "password123"
npm run dev
```

Abrí http://localhost:3000

## Usuarios de prueba

Todos con contraseña `password123`.

| Email             | Rol     | Saldo inicial |
|-------------------|---------|---------------|
| bob@test.com      | Spender | 0.1 BTC       |
| alice@test.com    | Buyer   | 0             |
| admin@test.com    | Admin   | 0             |

## Verificación end-to-end

Este flujo prueba las 6 fases del sistema. Abrí dos ventanas privadas (una para
Bob y otra para Alice).

### Camino feliz — producto físico

1. Bob (`bob@test.com`) entra a **Publicar** y crea un pedido:
   - Tipo: Físico
   - Título: "Auriculares X"
   - Monto: 50 USD
2. Bob mira su wallet → todavía tiene 0.1 BTC disponible, 0 bloqueado.
3. Alice (`alice@test.com`) entra a **Marketplace**, ve el listing, hace
   "Tomar este pedido", completa dirección y confirma.
4. Wallet de Bob → aparece la suma bloqueada. Wallet de Alice → sin cambios aún.
5. Alice abre la orden y sube tracking. Usá el código mágico
   `DEV-DELIVERED-NOW` con cualquier courier — el stub lo marca como entregado.
6. Disparar el cron manualmente para procesar entregas y auto-release:

   ```bash
   curl "http://localhost:3000/api/cron/tick?secret=dev-cron-secret-change-me"
   ```

   La primera invocación mueve la orden a `DELIVERED` y setea `autoReleaseAt`
   a 72h en el futuro (para física).
7. Bob puede **Confirmar recibido** en la orden para liberar el escrow al
   instante (o esperar el timeout).
8. Wallet de Alice → ahora tiene el BTC. Wallet de Bob → sin locked.
9. Ambos pueden dejar rating desde la orden.

### Camino con disputa

1. Alice toma otro listing y sube tracking (cualquiera que no sea `DEV-...`).
2. Bob abre disputa desde la orden.
3. Login como `admin@test.com` → **Admin** → resolver la disputa:
   - `RELEASED_TO_BUYER` libera a Alice
   - `REFUNDED_TO_SPENDER` devuelve a Bob

### Producto digital

1. Bob publica listing tipo **Digital**.
2. Alice lo toma (sin dirección de envío).
3. Alice abre la orden y pega el código/gift-card en el textarea.
4. La orden va directo a `DELIVERED` con auto-release en 24h (más corto que
   físico). Bob puede confirmar antes.

## Estructura

```
app/                 rutas (App Router)
  api/cron/tick/     endpoint del cron protegido por CRON_SECRET
  auth/              signin, signup
  admin/disputes/    panel de admin
  listings/[id]/     detalle + tomar
  orders/[id]/       dashboard de la orden (por rol + estado)
components/          nav, session provider
lib/
  escrow.ts          lock / release / refund — el corazón del sistema
  pricing.ts         precio BTC (CoinGecko + caché 60s)
  tracking.ts        stub del courier (convención DEV-DELIVERED-*)
  auto-release.ts    tick() del cron
  actions/           server actions (auth, listings, orders, disputes, ratings)
prisma/
  schema.prisma      modelos User, Wallet, Listing, Order, EscrowTx, ...
  seed.ts            bob, alice, admin
tests/               Vitest — escrow (invariantes + concurrencia), pricing, tracking
```

## Scripts

```bash
npm run dev          # dev server (Next.js + Turbopack)
npm run build        # build producción
npm run test         # vitest run
npm run db:migrate   # nueva migración interactiva
npm run db:studio    # Prisma Studio en el browser
npm run db:seed      # re-seed
npm run db:reset     # DROP + re-crear + re-seed (destructivo)
```

## Variables de entorno

Ver `.env.example`. Las importantes:

- `DATABASE_URL` — Neon connection string
- `NEXTAUTH_SECRET` — `openssl rand -base64 32`
- `CRON_SECRET` — secreto para el endpoint del cron
- `DEV_SEED_SATS` — saldo inicial del spender en el seed (default 0.1 BTC)

## Deploy

Falta configurar en Vercel/Railway:

1. Variables de entorno de arriba en el dashboard del hoster.
2. Un cron que llame `GET /api/cron/tick` cada 15 minutos, con el header
   `Authorization: Bearer <CRON_SECRET>`.
3. Prisma migrate en el build step (`prisma migrate deploy`).

## Roadmap

- Cifrado E2E del `digitalPayloadEncrypted` (hoy es texto plano)
- Chat interno por orden (modelo `Message` ya está en el schema)
- KYC opcional cuando se pase de BTC simulado a BTC custodial
- Migración a Lightning HODL invoices o multisig 2-de-3 (reemplaza `lib/escrow.ts`)
- Integración real con couriers (OCA, AfterShip) — hoy hay stub
