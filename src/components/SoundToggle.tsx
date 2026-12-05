"use client";
import { useEffect } from "react";
import { setSoundOn, unlockAudio, useSoundOn } from "@/lib/sound";

/** Turns the page, jar and paper sounds on or off for this device. */
export function SoundToggle() {
  const on = useSoundOn();

  // Browsers keep audio paused until the first tap or key press, so get it ready then.
  useEffect(() => {
    const ready = () => unlockAudio();
    window.addEventListener("pointerdown", ready, { capture: true });
    window.addEventListener("keydown", ready, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", ready, { capture: true });
      window.removeEventListener("keydown", ready, { capture: true });
    };
  }, []);

  return (
    <button
      type="button"
      className="btn btn-sm ml-auto sm:order-last"
      aria-pressed={on}
      onClick={() => setSoundOn(!on)}
      title={on ? "Turn sounds off" : "Turn sounds on"}
    >
      <svg
        viewBox="0 0 20 20"
        className="h-4 w-4"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M3 8h3l4-3.5v11L6 12H3z" strokeLinejoin="round" />
        {on ? (
          <path d="M13 7.5a3.5 3.5 0 0 1 0 5M15 5.5a6.5 6.5 0 0 1 0 9" strokeLinecap="round" />
        ) : (
          <path d="M13.5 8l4 4m0-4l-4 4" strokeLinecap="round" />
        )}
      </svg>
      Sound
      <span aria-hidden="true" className="text-muted">
        {on ? "on" : "off"}
      </span>
    </button>
  );
}
