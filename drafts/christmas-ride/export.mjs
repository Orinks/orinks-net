// Run Next on loopback and pass its port after the absolute output filename.
import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { JSDOM } from "jsdom";

const output = process.argv[2];
if (!output || !isAbsolute(output) || !relative(process.cwd(), resolve(output)).startsWith("../")) {
  throw new Error("Choose an absolute output filename outside the website checkout.");
}

const port = Number(process.argv[3] ?? 3100);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid loopback port.");
const response = await fetch(`http://127.0.0.1:${port}/christmas-ride`, {
  redirect: "error",
  signal: AbortSignal.timeout(45_000),
});
if (!response.ok) throw new Error(`Development route returned ${response.status}.`);
const { window } = new JSDOM(await response.text());
const draft = window.document.querySelector("#christmas-ride-draft");
const audio = draft?.querySelector("audio");
if (!audio || !draft.querySelector("style")) {
  throw new Error("The server response did not contain the complete draft.");
}
audio.dataset.sibling = "./Around-the-world-in-game.mp3";
const trailer = window.document.createElement("details");
trailer.className = "ride-trailer";
trailer.innerHTML = `<summary>Watch the trailer</summary>
  <video controls preload="none" aria-label="Santa’s World Tour trailer" src="./World-Tour-trailer.mp4"></video>
  <p>Footage and audio from Santa’s World Tour. Captions are built into the video.</p>
  <p>Trailer audio</p><audio controls preload="none" aria-label="Santa’s World Tour trailer audio" src="./World-Tour-trailer.mp3"></audio>
  <p><a href="./World-Tour-trailer-transcript.txt">Read the trailer transcript</a></p>`;
audio.closest("section").append(trailer);
const player = await readFile(new URL("./player.js", import.meta.url), "utf8");

await writeFile(output, `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src 'self' file: blob:">
  <title>Santa’s World Tour</title>
  <style>
    body { margin: 0; padding: clamp(.5rem, 3vw, 2rem); background: #0a1428; }
    main { max-width: 70rem; margin-inline: auto; }
  </style>
</head>
<body><main>${draft.outerHTML}</main><script>${player}
document.querySelectorAll("audio, video").forEach((media) => {
  media.addEventListener("play", () => {
    document.querySelectorAll("audio, video").forEach((other) => {
      if (other !== media) other.pause();
    });
  });
});
const trailerDetails = document.querySelector(".ride-trailer");
trailerDetails.addEventListener("toggle", () => {
  if (!trailerDetails.open) trailerDetails.querySelectorAll("audio, video").forEach((media) => media.pause());
});
</script></body>
</html>
`, "utf8");
window.close();
