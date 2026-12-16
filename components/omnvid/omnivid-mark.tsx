"use client";

interface OmnividMarkProps {
  expanded: boolean;
}

/**
 * Original OmniVid player mark.
 * The player frame stays steady while its playhead rotates down to signal
 * that the navigation drawer is opening.
 */
export function OmnividMark({ expanded }: OmnividMarkProps) {
  return (
    <span
      className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_0_24px_color-mix(in_oklch,var(--primary)_24%,transparent)] transition-[border-radius,box-shadow] duration-300 group-hover:rounded-[14px]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="size-8" fill="none">
        <path
          d="M8 9.5C8 7.567 9.567 6 11.5 6h17C30.433 6 32 7.567 32 9.5v17c0 1.933-1.567 3.5-3.5 3.5h-17C9.567 30 8 28.433 8 26.5v-17Z"
          stroke="currentColor"
          strokeWidth="2"
          opacity=".92"
        />
        <path d="M12 11h3M25 11h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity=".55" />
        <path d="M12 34h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".7" />
        <path d="M16 34h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M17 13.2c0-.77.84-1.25 1.5-.86l8.1 4.8a1 1 0 0 1 0 1.72l-8.1 4.8c-.66.39-1.5-.09-1.5-.86V13.2Z"
          fill="currentColor"
          style={{
            transformOrigin: "21.5px 18px",
            transform: expanded ? "rotate(90deg)" : "rotate(0deg)",
            transition: "transform 360ms cubic-bezier(.2,.8,.2,1)",
          }}
        />
        <circle cx="11.5" cy="27.5" r="1" fill="currentColor" opacity=".45" />
        <circle cx="28.5" cy="27.5" r="1" fill="currentColor" opacity=".45" />
      </svg>
      <span
        className="absolute -bottom-1 -right-1 flex size-3 items-center justify-center rounded-full border-2 border-primary bg-background transition-transform duration-300"
        style={{ transform: expanded ? "translateY(2px) scale(1)" : "translateY(-1px) scale(.75)" }}
      >
        <span className="size-1 rounded-full bg-primary" />
      </span>
    </span>
  );
}
