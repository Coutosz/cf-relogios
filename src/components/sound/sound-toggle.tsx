"use client";

import { IconButton } from "@/components/ui/button";
import { SoundOffIcon, SoundOnIcon } from "@/components/ui/icons";
import { playCue } from "./engine";
import { useMounted } from "@/components/store/use-mounted";
import { useSoundPrefs } from "./store";

/** Header toggle. Sound is OFF by default and never autoplays. */
export function SoundToggle({ className }: { className?: string }) {
  const enabled = useSoundPrefs((s) => s.enabled);
  const setEnabled = useSoundPrefs((s) => s.setEnabled);
  const mounted = useMounted();
  const on = mounted && enabled;
  return (
    <IconButton
      label={on ? "Desativar sons da interface" : "Ativar sons da interface"}
      aria-pressed={on}
      className={className}
      onClick={() => {
        const next = !on;
        setEnabled(next);
        if (next) playCue("tick"); // confirmation, triggered by the click itself
      }}
    >
      {on ? <SoundOnIcon size={19} /> : <SoundOffIcon size={19} className="text-mist" />}
    </IconButton>
  );
}
