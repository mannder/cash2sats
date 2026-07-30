import Link from "next/link";
import { auth, signOut } from "@/auth";
import { Button, buttonVariants } from "@/components/ui/button";

export async function Nav() {
  const session = await auth();

  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border/60">
      <nav className="mx-auto max-w-6xl flex items-center justify-between px-4 sm:px-6 h-14">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold tracking-tight"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            ₿
          </span>
          <span>comprasbtc</span>
        </Link>

        <div className="flex items-center gap-1 sm:gap-2 text-sm">
          <Link
            href="/marketplace"
            className="px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            Marketplace
          </Link>
          {session?.user ? (
            <>
              <Link
                href="/orders"
                className="hidden sm:inline px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                Órdenes
              </Link>
              <Link
                href="/wallet"
                className="hidden sm:inline px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                Wallet
              </Link>
              {session.user.role === "ADMIN" && (
                <Link
                  href="/admin/disputes"
                  className="hidden sm:inline px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  Admin
                </Link>
              )}
              <div className="w-px h-6 bg-border mx-1 hidden sm:block" />
              <Link
                href="/listings/new"
                className={buttonVariants({ variant: "default", size: "lg" })}
              >
                Publicar
              </Link>
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <Button
                  size="lg"
                  variant="ghost"
                  type="submit"
                  title={session.user.name ?? "Salir"}
                >
                  Salir
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/auth/signin"
                className={buttonVariants({ variant: "ghost", size: "lg" })}
              >
                Entrar
              </Link>
              <Link
                href="/auth/signup"
                className={buttonVariants({ variant: "default", size: "lg" })}
              >
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
