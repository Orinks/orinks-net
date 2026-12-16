"use client";

import { useEffect, useRef } from "react";

export function PreviewAudio({ src }: { src: string }) {
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    // Production serves these short MP3s without byte ranges. A local copy
    // makes the native timeline seekable. Keep the ordinary URL without JS,
    // on a network failure, or if playback started before hydration.
    const player = audio.current;
    if (!player) return;
    const controller = new AbortController();
    let url: string | undefined;

    async function loadClip(element: HTMLAudioElement) {
      const response = await fetch(src, { signal: controller.signal });
      if (!response.ok) return;
      const clip = await response.blob();
      if (controller.signal.aborted || !element.paused || element.currentTime !== 0) return;
      url = URL.createObjectURL(clip);
      element.preload = "metadata";
      element.src = url;
    }

    void loadClip(player).catch(() => {
      // The original audio source remains available.
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  return <audio controls preload="none" aria-labelledby="preview" className="w-full" src={src} ref={audio} />;
}
