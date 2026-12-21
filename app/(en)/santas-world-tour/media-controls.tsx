"use client";

import { useEffect } from "react";

export function WorldTourMediaControls() {
  useEffect(() => {
    const root = document.getElementById("santas-world-tour");
    const gameplay = root?.querySelector<HTMLAudioElement>("#ride-audio");
    if (!root || !gameplay) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    const controls = [...root.querySelectorAll<HTMLButtonElement>(".ride-chapter button")].map((button) => ({
      button,
      start: Number(button.dataset.start),
      label: button.getAttribute("aria-label")?.replace(/^Play /, "") ?? "",
    }));
    const players = [...root.querySelectorAll<HTMLMediaElement>("audio, video")];
    const status = root.querySelector("#ride-status");
    let pauseIndex = -1;
    const chapterAtPlayhead = () => controls.findLastIndex(({ start }) => start <= gameplay.currentTime);

    function label(index: number, verb: "Play" | "Pause") {
      const { button, label } = controls[index];
      button.textContent = `${verb} chapter`;
      button.setAttribute("aria-label", `${verb} ${label}`);
    }

    function update() {
      if (!gameplay) return;
      const next = gameplay.paused || gameplay.ended ? -1 : chapterAtPlayhead();
      if (pauseIndex === next) return;
      if (pauseIndex >= 0) label(pauseIndex, "Play");
      if (next >= 0) label(next, "Pause");
      pauseIndex = next;
    }

    const ready = () => {
      const duration = gameplay.duration;
      const last = controls.at(-1);
      if (last && Number.isFinite(duration) && duration > last.start) {
        controls.forEach(({ button }) => { button.hidden = false; });
      }
    };
    for (const event of ["play", "pause", "seeking", "seeked", "timeupdate", "ended"]) {
      gameplay.addEventListener(event, update, { signal });
    }
    gameplay.addEventListener("loadedmetadata", ready, { signal });
    gameplay.addEventListener("error", () => {
      const focused = controls.some(({ button }) => button === document.activeElement);
      if (focused) document.getElementById("preview-title")?.focus();
      controls.forEach(({ button }) => { button.hidden = true; });
      if (status) status.textContent = "The gameplay recording could not be loaded.";
    }, { signal });
    ready();

    controls.forEach(({ button, start }, index) => {
      button.addEventListener("click", () => {
        const current = !gameplay.ended && index === chapterAtPlayhead();
        if (current && !gameplay.paused) {
          gameplay.pause();
        } else {
          if (!current) gameplay.currentTime = start;
          gameplay.play().catch(() => {
            if (status) status.textContent = "Playback could not start. Try the recording controls.";
          });
        }
      }, { signal });
    });
    players.forEach((player) => player.addEventListener("play", () => {
      if (status) status.textContent = "";
      players.forEach((other) => { if (other !== player) other.pause(); });
    }, { signal }));
    const trailer = root.querySelector<HTMLDetailsElement>(".ride-trailer");
    trailer?.addEventListener("toggle", () => {
      if (!trailer.open) players.filter((player) => trailer.contains(player)).forEach((player) => player.pause());
    }, { signal });

    return () => listeners.abort();
  }, []);
  return null;
}
