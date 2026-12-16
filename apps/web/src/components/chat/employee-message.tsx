export function EmployeeMessage({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[min(500px,85%)] whitespace-pre-line rounded-xl bg-ink px-4 py-2.5 text-[15px] leading-relaxed text-white">
        {text}
      </p>
    </div>
  );
}
