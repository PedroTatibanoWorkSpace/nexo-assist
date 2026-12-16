import { cn } from "../../ui/class-names";

type OptionsPartProps = {
  question: string | null;
  options: string[];
  chosen: string | null;
  isActive: boolean;
  onChoose: (option: string) => void;
};

export function OptionsPart({ question, options, chosen, isActive, onChoose }: OptionsPartProps) {
  return (
    <fieldset className="mt-3">
      <legend className={question ? "mb-2.5 font-semibold text-ink" : "sr-only"}>
        {question ?? "Respostas rápidas"}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isChosen = option === chosen;
          return (
            <button
              key={option}
              type="button"
              disabled={!isActive}
              aria-pressed={isChosen}
              onClick={() => onChoose(option)}
              className={cn(
                "h-[34px] rounded-lg border px-3 text-sm font-medium transition-colors",
                isChosen
                  ? "border-primary-line bg-primary-soft text-primary"
                  : "border-line bg-white text-ink shadow-xs",
                isActive ? "hover:border-primary-line hover:bg-primary-soft" : "cursor-default",
                !isActive && !isChosen && "opacity-60",
              )}
            >
              {option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
