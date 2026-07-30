import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const SATS_PER_BTC = 100_000_000n;
const PRICE_USD = 68_000;
const PRICE_ARS = 82_000_000;

function fiatToSats(fiat: number, price: number): bigint {
  return BigInt(Math.round((fiat / price) * Number(SATS_PER_BTC)));
}

function btcToSats(btc: number): bigint {
  return BigInt(Math.round(btc * Number(SATS_PER_BTC)));
}

type ListingSeed = {
  kind: "PHYSICAL" | "DIGITAL";
  title: string;
  description: string;
  productUrl?: string;
  amountFiat: number;
  currency: "USD" | "ARS";
  shippingCity?: string;
  shippingCountry?: string;
};

type UserSeed = {
  email: string;
  name: string;
  balanceBtc: number;
  role?: "USER" | "ADMIN";
  ratingAvg?: number;
  ratingCount?: number;
  listings?: ListingSeed[];
};

const USERS: UserSeed[] = [
  {
    email: "bob@test.com",
    name: "Bob Álvarez",
    balanceBtc: 0.1,
    ratingAvg: 4.8,
    ratingCount: 23,
    listings: [
      {
        kind: "PHYSICAL",
        title: "Auriculares Sony WH-1000XM5",
        description:
          "Noise cancelling, negros, sellados. Prefiero envío por Correo Argentino o MercadoEnvíos. Modelo exacto del link — no acepto otras variantes.",
        productUrl: "https://www.sony.com.ar/electronics/headband-headphones/wh-1000xm5",
        amountFiat: 380_000,
        currency: "ARS",
        shippingCity: "CABA",
        shippingCountry: "Argentina",
      },
      {
        kind: "PHYSICAL",
        title: "Zapatillas Nike Air Max 90 · talle 42",
        description:
          "Color blanco/negro clásico. Talle 42 EU (US 9). Sellado en caja. Envío a Villa Urquiza.",
        productUrl: "https://www.nike.com/ar/t/air-max-90-shoes",
        amountFiat: 170_000,
        currency: "ARS",
        shippingCity: "CABA",
        shippingCountry: "Argentina",
      },
    ],
  },
  {
    email: "carla@test.com",
    name: "Carla Ferreyra",
    balanceBtc: 0.5,
    ratingAvg: 4.95,
    ratingCount: 61,
    listings: [
      {
        kind: "PHYSICAL",
        title: "Cámara Fujifilm X-T5 (body)",
        description:
          "Solo el body, sin lente. Color plateado. Nueva, sellada, con garantía oficial. Envío asegurado a Palermo.",
        productUrl: "https://fujifilm-x.com/global/products/cameras/x-t5/",
        amountFiat: 2_200_000,
        currency: "ARS",
        shippingCity: "CABA",
        shippingCountry: "Argentina",
      },
      {
        kind: "PHYSICAL",
        title: "Kindle Paperwhite 11ª gen · 16GB",
        description:
          "Sin publicidad, con luz cálida ajustable. En caja sellada. Cualquier variante negra.",
        productUrl: "https://www.amazon.com/dp/B09TMZKQR7",
        amountFiat: 195_000,
        currency: "ARS",
        shippingCity: "Rosario",
        shippingCountry: "Argentina",
      },
      {
        kind: "DIGITAL",
        title: "Diseño de logo minimalista (freelance)",
        description:
          "Necesito un logo para mi marca de café de especialidad. Estilo minimal, blanco y negro, tipográfico. 3 propuestas iniciales y hasta 2 rondas de cambios. Entrega: SVG + PNG + guía de uso.",
        amountFiat: 260_000,
        currency: "ARS",
      },
    ],
  },
  {
    email: "diego@test.com",
    name: "Diego Rossi",
    balanceBtc: 0.05,
    ratingAvg: 4.6,
    ratingCount: 12,
    listings: [
      {
        kind: "DIGITAL",
        title: "Gift card Steam USD 50",
        description:
          "Código digital de Steam por USD 50 (región Argentina o global). Enviar por chat interno tras compra.",
        productUrl: "https://store.steampowered.com/digitalgiftcards/",
        amountFiat: 50,
        currency: "USD",
      },
      {
        kind: "DIGITAL",
        title: "Licencia anual JetBrains IntelliJ IDEA Ultimate",
        description:
          "Licencia individual, no comercial. Preferentemente asociada a mi email (te lo paso por chat).",
        productUrl: "https://www.jetbrains.com/idea/buy/",
        amountFiat: 249,
        currency: "USD",
      },
    ],
  },
  {
    email: "elena@test.com",
    name: "Elena Muñoz",
    balanceBtc: 0.2,
    ratingAvg: 4.9,
    ratingCount: 38,
    listings: [
      {
        kind: "DIGITAL",
        title: "Traducción ES→EN · hasta 2000 palabras",
        description:
          "Necesito traducir un pitch deck de startup del español al inglés técnico. Aprox 1500 palabras. Entrega en 48hs con versión editable en Google Docs.",
        amountFiat: 105_000,
        currency: "ARS",
      },
      {
        kind: "DIGITAL",
        title: "Suscripción Spotify Premium · 12 meses",
        description:
          "Cuenta individual, no familiar. Podés regalarme la suscripción desde tu cuenta o pasarme código. Región Argentina o Chile.",
        productUrl: "https://www.spotify.com/ar/premium/",
        amountFiat: 156_000,
        currency: "ARS",
      },
      {
        kind: "PHYSICAL",
        title: "Whey Protein Isolate 5lb · sabor chocolate",
        description:
          "Marca Optimum Nutrition o similar. 5lb (2.27kg). Sabor chocolate o vainilla. Envío a Belgrano.",
        amountFiat: 85_000,
        currency: "ARS",
        shippingCity: "CABA",
        shippingCountry: "Argentina",
      },
    ],
  },
  {
    email: "fer@test.com",
    name: "Fernando Chen",
    balanceBtc: 0.15,
    ratingAvg: 4.4,
    ratingCount: 7,
    listings: [
      {
        kind: "PHYSICAL",
        title: "Notebook Lenovo ThinkPad T14 Gen 4",
        description:
          "Ryzen 7 PRO / 32GB / 1TB SSD. Nuevo, sellado. Modelo exacto del link. Envío a domicilio con seguro.",
        productUrl: "https://www.lenovo.com/ar/es/p/laptops/thinkpad/thinkpadt/thinkpad-t14-gen-4-14-inch-amd/len101t0084",
        amountFiat: 1_900_000,
        currency: "ARS",
        shippingCity: "Córdoba",
        shippingCountry: "Argentina",
      },
      {
        kind: "DIGITAL",
        title: "Clase de inglés conversacional · 4 sesiones de 1hs",
        description:
          "Nivel intermedio a avanzado. Horario a coordinar por Zoom. Materiales incluidos. Primera clase es diagnóstico.",
        amountFiat: 45_000,
        currency: "ARS",
      },
    ],
  },
  {
    email: "alice@test.com",
    name: "Alice López",
    balanceBtc: 0,
    ratingAvg: 4.7,
    ratingCount: 15,
  },
  {
    email: "admin@test.com",
    name: "Admin",
    balanceBtc: 0,
    role: "ADMIN",
  },
];

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);

  console.log("Seeding users + wallets…");
  for (const u of USERS) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        role: u.role ?? "USER",
        ratingAvg: u.ratingAvg ?? 0,
        ratingCount: u.ratingCount ?? 0,
      },
      create: {
        email: u.email,
        name: u.name,
        passwordHash,
        role: u.role ?? "USER",
        ratingAvg: u.ratingAvg ?? 0,
        ratingCount: u.ratingCount ?? 0,
        wallet: { create: { balanceSats: btcToSats(u.balanceBtc) } },
      },
    });
    console.log(`  ✓ ${u.email}`);
  }

  // Clean out any OPEN listings from these seed spenders so re-runs don't duplicate.
  const spenderEmails = USERS.filter((u) => u.listings?.length).map((u) => u.email);
  const spenders = await prisma.user.findMany({
    where: { email: { in: spenderEmails } },
    select: { id: true, email: true },
  });
  const byEmail = new Map(spenders.map((s) => [s.email, s.id]));

  await prisma.listing.deleteMany({
    where: {
      spenderId: { in: spenders.map((s) => s.id) },
      status: "OPEN",
      order: null,
    },
  });

  console.log("Seeding sample listings…");
  const inTwoWeeks = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const toCreate: Prisma.ListingCreateManyInput[] = [];
  for (const u of USERS) {
    if (!u.listings) continue;
    const spenderId = byEmail.get(u.email);
    if (!spenderId) continue;
    for (const l of u.listings) {
      const price = l.currency === "USD" ? PRICE_USD : PRICE_ARS;
      toCreate.push({
        spenderId,
        kind: l.kind,
        title: l.title,
        description: l.description,
        productUrl: l.productUrl,
        amountFiat: l.amountFiat.toString(),
        currency: l.currency,
        priceBtcSnapshot: price.toString(),
        amountSats: fiatToSats(l.amountFiat, price),
        shippingCity: l.kind === "PHYSICAL" ? l.shippingCity ?? null : null,
        shippingCountry: l.kind === "PHYSICAL" ? l.shippingCountry ?? null : null,
        expiresAt: inTwoWeeks,
      });
    }
  }
  const { count } = await prisma.listing.createMany({ data: toCreate });
  console.log(`  ✓ ${count} listings creados`);

  console.log("\n✔ Listo. Password de todos: password123");
  console.log("  Marketplace: http://localhost:3000/marketplace");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
