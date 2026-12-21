/* Runs in the server-rendered draft and the exported local document. */
(() => {
  const root = document.getElementById("christmas-ride-draft");
  if (!root || root.dataset.playerReady) return;
  root.dataset.playerReady = "true";

  const audio = root.querySelector("#ride-audio");
  const picker = root.querySelector("#ride-picker");
  const input = root.querySelector("#ride-file");
  const status = root.querySelector("#ride-status");
  const chapters = [...root.querySelectorAll("[data-start]")];
  const chapterStarts = chapters.map((button) => Number(button.dataset.start));
  const chapterNames = chapters.map((button) => button.getAttribute("aria-label").slice(5));
  let blobUrl;
  let pending;
  let pauseIndex = -1;
  let sourceVersion = 0;
  let chapterRequest = 0;

  function message(text) {
    status.textContent = text;
  }

  function chapterAtPlayhead() {
    return chapterStarts.findLastIndex((start) => start <= audio.currentTime);
  }

  function labelChapter(index, verb) {
    chapters[index].textContent = verb + " chapter";
    chapters[index].setAttribute("aria-label", verb + " " + chapterNames[index]);
  }

  function updateChapters() {
    const nextIndex = audio.hidden || audio.paused || audio.ended ? -1 : chapterAtPlayhead();
    if (nextIndex === pauseIndex) return;
    if (pauseIndex !== -1) labelChapter(pauseIndex, "Play");
    if (nextIndex !== -1) labelChapter(nextIndex, "Pause");
    pauseIndex = nextIndex;
  }

  function unavailable(text) {
    clearTimeout(pending);
    const focus = document.activeElement;
    audio.hidden = true;
    updateChapters();
    chapters.forEach((button) => { button.hidden = true; });
    picker.hidden = false;
    if (focus === audio || chapters.includes(focus)) input.focus();
    message(text);
  }

  function ready() {
    if (audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA || !audio.hidden) return;
    const lastChapter = chapterStarts.at(-1);
    if (!Number.isFinite(audio.duration) || audio.duration <= lastChapter) {
      unavailable("This file is too short for the listening guide. Choose the full recording.");
      return;
    }
    clearTimeout(pending);
    audio.hidden = false;
    chapters.forEach((button) => { button.hidden = false; });
    updateChapters();
    if (document.activeElement === input) audio.focus();
    picker.hidden = true;
    message("Recording ready.");
  }

  function load(source) {
    const version = ++sourceVersion;
    clearTimeout(pending);
    audio.pause();
    audio.hidden = true;
    chapters.forEach((button) => { button.hidden = true; });
    updateChapters();
    message("Checking the recording…");
    audio.src = source;
    audio.load();
    pending = setTimeout(() => {
      if (version === sourceVersion && audio.hidden) {
        unavailable("The recording hasn’t loaded. Choose the MP3 to try again.");
      }
    }, 8000);
  }

  audio.addEventListener("canplay", ready);
  audio.addEventListener("error", () => {
    if (audio.error) unavailable("The recording is unavailable or could not be played. Choose the MP3 to listen.");
  });
  for (const event of ["play", "pause", "seeking", "seeked", "timeupdate", "ended"]) {
    audio.addEventListener(event, updateChapters);
  }
  audio.addEventListener("play", () => message(""));

  chapters.forEach((button, index) => {
    button.addEventListener("click", async () => {
      if (audio.hidden) return;
      const request = ++chapterRequest;
      const isCurrent = !audio.ended && index === chapterAtPlayhead();
      if (isCurrent && !audio.paused) {
        audio.pause();
        updateChapters();
        return;
      }
      const version = sourceVersion;
      try {
        if (!isCurrent) audio.currentTime = chapterStarts[index];
        await audio.play();
      } catch {
        if (request === chapterRequest && version === sourceVersion) {
          message("Playback could not start. Try again using a chapter button or the recording controls.");
        }
      }
      updateChapters();
    });
  });

  input.addEventListener("change", () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".mp3") || file.size === 0) {
      message("Choose a non-empty MP3 file.");
      return;
    }
    const previous = blobUrl;
    blobUrl = URL.createObjectURL(file);
    load(blobUrl);
    if (previous) URL.revokeObjectURL(previous);
  });
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted && blobUrl) URL.revokeObjectURL(blobUrl);
  });

  if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) ready();
  else if (audio.dataset.sibling) load(audio.dataset.sibling);
  else unavailable("Choose your local recording to listen.");
})();
