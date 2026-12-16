"use client";

import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { type SignInState, signIn } from "./actions";

const initialState: SignInState = { error: null, email: "" };

const fieldClass =
  "h-12 w-full rounded-[10px] border border-line bg-white pl-10 pr-11 text-[15px] text-ink placeholder:text-muted shadow-xs outline-none transition focus:border-primary focus:ring-4 focus:ring-primary-line/60";

export function LoginForm({ requiresAccessCode }: { requiresAccessCode: boolean }) {
  const [state, action, isPending] = useActionState(signIn, initialState);
  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const [isForgotHintVisible, setForgotHintVisible] = useState(false);

  return (
    <form action={action} className="space-y-5" noValidate>
      <div className="space-y-2">
        <label htmlFor="email" className="block text-sm font-medium text-ink">
          E-mail corporativo
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder="nome.sobrenome@nexo.com.br"
            defaultValue={state.email}
            required
            className={fieldClass}
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <label htmlFor="password" className="block text-sm font-medium text-ink">
            Senha
          </label>
          <button
            type="button"
            onClick={() => setForgotHintVisible((isVisible) => !isVisible)}
            className="text-sm font-medium text-link hover:underline"
          >
            Esqueci minha senha
          </button>
        </div>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input
            id="password"
            name="password"
            type={isPasswordVisible ? "text" : "password"}
            autoComplete="current-password"
            required
            className={fieldClass}
          />
          <button
            type="button"
            onClick={() => setPasswordVisible((isVisible) => !isVisible)}
            aria-label={isPasswordVisible ? "Esconder senha" : "Mostrar senha"}
            className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-subtle hover:bg-surface"
          >
            {isPasswordVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {isForgotHintVisible ? (
          <p className="text-sm text-subtle">
            Redefina pelo portal senha.nexo.com.br. Nesta demonstração, qualquer senha entra.
          </p>
        ) : null}
      </div>

      {requiresAccessCode ? (
        <div className="space-y-2">
          <label htmlFor="accessCode" className="block text-sm font-medium text-ink">
            Código de acesso da demonstração
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <input
              id="accessCode"
              name="accessCode"
              autoComplete="off"
              required
              className={fieldClass}
            />
          </div>
        </div>
      ) : null}

      <label className="flex items-center gap-2.5 text-sm text-body">
        <input
          type="checkbox"
          name="remember"
          defaultChecked
          className="size-4 rounded accent-primary"
        />
        Manter conectado neste computador
      </label>

      <p role="alert" aria-live="polite" className="min-h-5 text-sm text-danger">
        {state.error}
      </p>

      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? "Entrando..." : "Entrar"}
        <ArrowRight />
      </Button>
    </form>
  );
}
