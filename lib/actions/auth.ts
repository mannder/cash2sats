"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/auth";
import { redirect } from "next/navigation";

const signupSchema = z.object({
  name: z.string().trim().min(2, "Nombre demasiado corto").max(80),
  email: z.string().email("Email inválido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});

export type SignupState = { error?: string } | undefined;

export async function signupAction(
  _prev: SignupState,
  formData: FormData
): Promise<SignupState> {
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { name, email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (existing) return { error: "Ese email ya está registrado" };

  const passwordHash = await bcrypt.hash(password, 10);
  const seedSats = BigInt(process.env.DEV_SEED_SATS ?? "0");

  await prisma.user.create({
    data: {
      name,
      email: normalizedEmail,
      passwordHash,
      wallet: { create: { balanceSats: seedSats } },
    },
  });

  await signIn("credentials", {
    email: normalizedEmail,
    password,
    redirect: false,
  });

  redirect("/wallet");
}
