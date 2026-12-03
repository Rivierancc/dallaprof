import { useEffect, useState } from "react";
import { audioReady, unlockAudio } from "@/lib/sounds";

/** Try autoplay first; browser policy may still require a real gesture. */
export function useDisplayAudio() {
  const [soundOn, setSoundOn] = useState(false);
  useEffect(() => {
    let active = true;
    const enable = () => {
      if (audioReady()) {
        setSoundOn(true);
        return;
      }
      void unlockAudio().then((ok) => { if (active) setSoundOn(ok); });
    };
    enable();
    window.addEventListener("pointerdown", enable);
    window.addEventListener("keydown", enable);
    const check = window.setInterval(() => setSoundOn(audioReady()), 1000);
    return () => {
      active = false;
      window.clearInterval(check);
      window.removeEventListener("pointerdown", enable);
      window.removeEventListener("keydown", enable);
    };
  }, []);
  return soundOn;
}