"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { devTopup } from "@/lib/escrow";

const DEV_TOPUP_AMOUNT = BigInt(1_000_000); // 0.01 BTC

export async function devTopupAction() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Not allowed in production");
  }
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  await devTopup({
    userId: session.user.id,
    sats: DEV_TOPUP_AMOUNT,
    memo: "manual dev topup",
  });

  revalidatePath("/wallet");
}
