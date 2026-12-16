"use client";

import { RotateCcwKey } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PasswordResetButton() {
  const [isRequested, setRequested] = useState(false);
  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" onClick={() => setRequested(true)} disabled={isRequested}>
        <RotateCcwKey />
        Redefinir senha
      </Button>
      <p aria-live="polite" className="text-xs text-muted">
        {isRequested ? "Simulado: nenhum e-mail é enviado na demonstração." : null}
      </p>
    </div>
  );
}
