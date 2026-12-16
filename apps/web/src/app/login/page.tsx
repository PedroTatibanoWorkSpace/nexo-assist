import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NexoLogo } from "@/components/brand/nexo-logo";
import { homeFor } from "@/server/auth/access";
import { currentUser } from "@/server/auth/session";
import { environment } from "@/server/env";
import { LoginForm } from "./login-form";
import { ProductPreview, ProductStats } from "./product-preview";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  const user = await currentUser();
  if (user) {
    redirect(homeFor(user));
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.08fr_1fr]">
      <section className="hidden flex-col bg-ink px-16 pt-10 pb-12 lg:flex">
        <NexoLogo tone="light" />
        <ProductPreview />
        <ProductStats />
      </section>

      <section className="flex flex-col px-8 py-10 lg:px-[125px]">
        <p className="text-right text-sm text-subtle">
          Problema para entrar? <span className="font-medium text-link">Ligue no ramal 4000</span>
        </p>

        <div className="mx-auto flex w-full max-w-[384px] flex-1 flex-col justify-center py-12">
          <NexoLogo className="mb-10 lg:hidden" />
          <h2 className="font-serif text-[40px] leading-tight text-ink">Entrar</h2>
          <p className="mt-2 mb-8 text-[15px] text-subtle">
            Use seu e-mail corporativo e a senha da rede Nexo.
          </p>
          <LoginForm requiresAccessCode={environment().DEMO_ACCESS_CODE !== ""} />
          <p className="mt-6 border-t border-line pt-5 text-sm leading-relaxed text-muted">
            Demonstração: entre como <span className="text-ink">ana.souza@nexo.com.br</span>{" "}
            (funcionária) ou <span className="text-ink">rafael.lima@nexo.com.br</span> (analista),
            com qualquer senha.
          </p>
        </div>

        <footer className="flex justify-between text-[13px] text-muted">
          <span>© 2026 Nexo · Service desk de TI</span>
          <span>Privacidade e uso de dados</span>
        </footer>
      </section>
    </main>
  );
}
