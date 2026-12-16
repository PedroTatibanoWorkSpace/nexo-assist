import { policy } from "../policy.config";

export type OutOfScopeArea = (typeof policy.outOfScopeAreas)[number]["id"] | "other";

export function buildScopeRedirect(area: OutOfScopeArea): string {
  const itScope = "Aqui eu cuido só de TI: acessos, rede e VPN, equipamentos, programas e e-mail.";
  const known = policy.outOfScopeAreas.find((entry) => entry.id === area);
  if (known === undefined) {
    return `Esse assunto não é de TI, então não consigo ajudar por aqui. ${itScope}`;
  }
  return `Esse assunto é com ${known.label}. Procure ${known.contact}. ${itScope}`;
}
