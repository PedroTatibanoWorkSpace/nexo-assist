import { differenceInCalendarDays } from "date-fns";
import { KeyRound, Lock, Mail } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { requireEmployee } from "@/server/auth/access";
import { PasswordResetButton } from "./password-reset-button";

export const metadata: Metadata = { title: "Meu perfil" };

export default async function ProfilePage() {
  const employee = await requireEmployee();
  const passwordAge = differenceInCalendarDays(new Date(), employee.passwordChangedAt);

  return (
    <>
      <PageHeader title="Meu perfil" />
      <main className="flex-1 overflow-y-auto px-8 py-14">
        <div className="mx-auto max-w-[574px] space-y-6">
          <div>
            <h1 className="text-[26px] font-semibold tracking-tight text-ink">Meu perfil</h1>
            <p className="mt-1 text-[15px] text-subtle">
              Seus dados de acesso ao service desk de TI.
            </p>
          </div>

          <dl className="divide-y divide-line rounded-xl border border-line bg-white shadow-xs">
            <div className="grid grid-cols-[168px_1fr] items-center px-6 py-4">
              <dt className="text-sm text-subtle">Nome</dt>
              <dd className="text-[15px] text-ink">{employee.name}</dd>
            </div>
            <div className="grid grid-cols-[168px_1fr_auto] items-center px-6 py-4">
              <dt className="text-sm text-subtle">E-mail corporativo</dt>
              <dd className="text-[15px] text-ink">{employee.email}</dd>
              <dd className="flex items-center gap-1.5 text-[13px] text-subtle">
                <Lock className="size-3.5" />
                Gerenciado pela TI
              </dd>
            </div>
          </dl>

          <section className="overflow-hidden rounded-xl border border-line bg-white shadow-xs">
            <div className="flex items-center gap-4 px-6 py-5">
              <span className="grid size-10 place-items-center rounded-full bg-surface text-subtle">
                <KeyRound className="size-[18px]" />
              </span>
              <div className="flex-1">
                <h2 className="text-[15px] font-semibold text-ink">Senha</h2>
                <p className="text-sm text-subtle">
                  {passwordAge === 0 ? "Alterada hoje" : `Alterada há ${passwordAge} dias`}
                </p>
              </div>
              <PasswordResetButton />
            </div>
            <p className="flex items-center gap-2 border-t border-line bg-surface px-6 py-3 text-[13px] text-subtle">
              <Mail className="size-3.5" />
              Enviaremos um link de redefinição para {employee.email}.
            </p>
          </section>
        </div>
      </main>
    </>
  );
}
