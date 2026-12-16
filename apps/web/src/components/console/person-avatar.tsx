import { initialsOf } from "../shell/initials";
import { cn } from "../ui/class-names";

const tones = [
  "bg-[#e0ecfa] text-[#1d5fa8]",
  "bg-[#f8e6d8] text-[#9a4f16]",
  "bg-[#ebe4f7] text-[#5b3d9a]",
  "bg-[#ddf1e6] text-[#1f7349]",
  "bg-[#f8e1e6] text-[#a3324d]",
  "bg-[#eceef1] text-[#4b5360]",
  "bg-[#faf0d2] text-[#8a6200]",
];

export function PersonAvatar({
  name,
  size = "md",
  isOnline = false,
}: {
  name: string;
  size?: "sm" | "md";
  isOnline?: boolean;
}) {
  const tone =
    tones[
      [...name].reduce((total, character) => total + character.charCodeAt(0), 0) % tones.length
    ];
  return (
    <span className="relative inline-flex shrink-0 self-start">
      <span
        aria-hidden="true"
        className={cn(
          "grid place-items-center rounded-full font-semibold",
          tone,
          size === "md" ? "size-11 text-sm" : "size-9 text-xs",
        )}
      >
        {initialsOf(name)}
      </span>
      {isOnline ? (
        <span
          aria-hidden="true"
          className="absolute right-0 bottom-0 size-3 rounded-full border-2 border-white bg-success"
        />
      ) : null}
    </span>
  );
}
