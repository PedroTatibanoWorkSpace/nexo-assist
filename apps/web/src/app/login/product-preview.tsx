const stats = [
  { value: "8 s", label: "primeira resposta, em média" },
  { value: "72%", label: "resolvidos sem fila" },
  { value: "6", label: "analistas online agora", isLive: true },
];

export function ProductPreview() {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <p className="text-sm text-[#989ca2]">Service desk de TI da Nexo</p>
      <h1 className="mt-4 max-w-[600px] font-serif text-[52px] leading-[1.08] tracking-[-0.01em] text-white">
        Seu problema de TI, resolvido em uma conversa.
      </h1>
      <p className="mt-6 max-w-[480px] text-base leading-relaxed text-[#afb3b7]">
        Descreva o que está acontecendo. O assistente consulta seus chamados, busca na central de
        ajuda e chama um analista quando precisa.
      </p>

      <div
        aria-hidden="true"
        className="mt-10 w-full max-w-[482px] space-y-3 rounded-2xl border border-ink-line bg-ink-raised p-5"
      >
        <div className="flex justify-end">
          <p className="rounded-xl bg-white px-3.5 py-2 text-sm text-ink">
            Meu notebook não conecta na VPN. Erro 809.
          </p>
        </div>
        <p className="text-xs text-[#9aa0a8]">
          <span className="font-semibold text-white">Nexo Assist</span> consultou seus chamados ·
          criou um chamado
        </p>
        <p className="max-w-[366px] rounded-xl bg-ink-bubble px-3.5 py-2.5 text-sm leading-relaxed text-white">
          Pronto: abri o chamado com prioridade alta. Um analista fala com você em até 4 h úteis.
        </p>
        <p className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs text-subtle">
          <span className="size-1.5 rounded-full bg-warning" />
          <span className="font-semibold text-ink">INC-20517</span> Rede e VPN · Alta · em até 4 h
        </p>
      </div>
    </div>
  );
}

export function ProductStats() {
  return (
    <dl
      aria-label="Números ilustrativos"
      className="grid grid-cols-3 border-t border-ink-line pt-6"
    >
      {stats.map((stat, index) => (
        <div key={stat.label} className={index > 0 ? "border-l border-ink-line pl-6" : ""}>
          <dt className="sr-only">{stat.label}</dt>
          <dd className="flex items-center gap-2 font-serif text-[32px] leading-none text-white">
            {stat.value}
            {stat.isLive ? <span className="size-2 rounded-full bg-success" /> : null}
          </dd>
          <dd className="mt-2 text-sm text-[#9aa0a8]">{stat.label}</dd>
        </div>
      ))}
    </dl>
  );
}
