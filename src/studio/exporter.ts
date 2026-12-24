import { ASPECTS, type Aspect, type Clip, type Media, type Project, type Track } from "./types";
import { clamp, fadeFactor } from "./utils";

export type ExportOptions = {
  project: Project;
  media: Map<string, Media>;
  aspect: Aspect;
  /** Length of the shorter side in pixels. */
  resolution: number;
  fps: number;
  /** Preferred container. Falls back to whatever this browser can record. */
  format?: "mp4" | "webm";
  signal: AbortSignal;
  onProgress: (fraction: number) => void;
  /** Desired output size in MiB. The encoder targets this size; exact size varies by content and browser. */
  targetSizeMB?: number;
};

export type ExportResult = { blob: Blob; mime: string; extension: string };

type Runtime = {
  clip: Clip;
  track: Track;
  media: Media;
  element?: HTMLMediaElement;
  image?: HTMLImageElement;
  gain?: GainNode;
  playing: boolean;
};

// Prefer Chrome's broadly supported WebM path on mobile/desktop, with MP4
// retained as an explicit option when the browser reports native support.
const MIME_CANDIDATES: Array<{ mime: string; extension: string }> = [
  { mime: "video/webm;codecs=vp8,opus", extension: "webm" },
  { mime: "video/webm;codecs=vp9,opus", extension: "webm" },
  { mime: "video/webm", extension: "webm" },
  { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", extension: "mp4" },
];

/** Containers this browser can record to, best first. */
export function availableFormats(): Array<"mp4" | "webm"> {
  if (typeof MediaRecorder === "undefined") return [];
  const found = new Set<"mp4" | "webm">();
  for (const c of MIME_CANDIDATES) if (MediaRecorder.isTypeSupported(c.mime)) found.add(c.extension as "mp4" | "webm");
  return Array.from(found);
}

export function exportSupported(): boolean {
  return typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
}

export function frameSize(aspect: Aspect, resolution: number): { width: number; height: number } {
  const ratio = ASPECTS[aspect];
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return ratio >= 1 ? { width: even(resolution * ratio), height: even(resolution) } : { width: even(resolution), height: even(resolution / ratio) };
}

function waitFor(element: HTMLMediaElement | HTMLImageElement, events: string[], ready: () => boolean, timeout = 10000): Promise<void> {
  return new Promise((resolve) => {
    if (ready()) return resolve();
    const done = () => {
      window.clearTimeout(timer);
      events.forEach((name) => element.removeEventListener(name, done));
      resolve();
    };
    const timer = window.setTimeout(done, timeout);
    events.forEach((name) => element.addEventListener(name, done, { once: true }));
  });
}

function colorFilter(clip: Clip): string {
  const exposure = clip.exposure ?? 0;
  const contrast = (clip.contrast ?? 100) / 100;
  const temperature = clip.temperature ?? 0;
  const saturation = (clip.saturation ?? 100) / 100;
  const hue = (clip.hue ?? 0) - temperature * 0.12;
  const warm = Math.max(0, temperature) / 500;
  const lift = clip.lift ?? 0;
  const gamma = clip.gamma ?? 1;
  const gain = clip.gain ?? 1;
  return `brightness(${Math.pow(2, exposure) * Math.max(0.05, 1 + lift) / gamma}) contrast(${contrast * gain}) saturate(${saturation}) hue-rotate(${hue}deg) sepia(${warm})`;
}

function drawFitted(ctx: CanvasRenderingContext2D, source: CanvasImageSource, sw: number, sh: number, cw: number, ch: number, clip: Clip, alpha: number, time: number) {
  if (!sw || !sh || alpha <= 0) return;
  const base = clip.fit === "cover" ? Math.max(cw / sw, ch / sh) : Math.min(cw / sw, ch / sh);
  const duration = clip.transitionDuration ?? 0.6;
  const progress = clip.transitionIn && clip.transitionIn !== "none" && duration > 0 ? clamp((time - clip.start) / duration, 0, 1) : 1;
  const transition = clip.transitionIn ?? "none";
  const transitionAlpha = transition === "fade" ? progress : 1;
  const transitionScale = transition === "zoom" ? 0.72 + progress * 0.28 : 1;
  const scale = base * clip.zoom * transitionScale;
  const w = sw * scale;
  const h = sh * scale;
  const offsetX = transition === "slide-left" ? (1 - progress) * cw : transition === "slide-right" ? (progress - 1) * cw : 0;
  ctx.save();
  ctx.globalAlpha = clamp(alpha * transitionAlpha, 0, 1);
  ctx.filter = colorFilter(clip);
  ctx.drawImage(source, (cw - w) / 2 + offsetX, (ch - h) / 2, w, h);
  ctx.restore();
}


function chromaKeySource(
  source: CanvasImageSource, sw: number, sh: number, clip: Clip, canvas: HTMLCanvasElement,
): HTMLCanvasElement | null {
  if (!sw || !sh) return null;
  // Cap per-frame pixel work for mobile devices while preserving the source aspect ratio.
  const scale = Math.min(1, 640 / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const keyCtx = canvas.getContext("2d", { willReadFrequently: true });
  if (!keyCtx) return null;
  keyCtx.clearRect(0, 0, width, height);
  keyCtx.drawImage(source, 0, 0, width, height);
  const frame = keyCtx.getImageData(0, 0, width, height);
  const pixels = frame.data;
  const hex = (clip.chromaKeyColor ?? "#00ff00").replace("#", "");
  const keyR = parseInt(hex.slice(0, 2), 16) || 0;
  const keyG = parseInt(hex.slice(2, 4), 16) || 255;
  const keyB = parseInt(hex.slice(4, 6), 16) || 0;
  const threshold = clip.chromaKeyThreshold ?? 95;
  const softness = Math.max(1, clip.chromaKeySoftness ?? 45);
  for (let i = 0; i < pixels.length; i += 4) {
    const dr = pixels[i] - keyR, dg = pixels[i + 1] - keyG, db = pixels[i + 2] - keyB;
    const distance = Math.sqrt(dr * dr + dg * dg + db * db);
    const alpha = clamp((distance - threshold) / softness, 0, 1);
    pixels[i + 3] = Math.round(pixels[i + 3] * alpha);
  }
  keyCtx.putImageData(frame, 0, 0);
  return canvas;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const attempt = line ? line + " " + word : word;
      if (line && ctx.measureText(attempt).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = attempt;
    }
    lines.push(line);
  }
  return lines;
}

function drawTitle(ctx: CanvasRenderingContext2D, clip: Clip, cw: number, ch: number, alpha: number) {
  const text = clip.text ?? "";
  if (!text.trim() || alpha <= 0) return;
  const style = clip.titleStyle ?? "center";
  const size = clip.size ?? 1;
  const px = cw * (style === "center" ? 0.064 : style === "lower" ? 0.04 : 0.028) * size;
  const weight = style === "subtitle" ? 600 : 800;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.font = weight + " " + px + 'px Manrope, "DM Sans", sans-serif';
  ctx.textBaseline = "top";
  const lineHeight = px * (style === "center" ? 1.1 : 1.15);
  const color = clip.color ?? "#ffffff";

  if (style === "center") {
    const lines = wrapLines(ctx, text, cw * 0.84);
    const top = (ch - lines.length * lineHeight) / 2;
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = cw * 0.02;
    lines.forEach((line, i) => ctx.fillText(line, cw / 2, top + i * lineHeight));
  } else if (style === "lower") {
    const barW = cw * 0.007;
    const gap = cw * 0.018;
    const x = cw * 0.06;
    const lines = wrapLines(ctx, text, cw * 0.8);
    const height = lines.length * lineHeight;
    const top = ch - cw * 0.09 - height;
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = cw * 0.02;
    ctx.fillStyle = "#b8e99b";
    ctx.fillRect(x, top, barW, height);
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    lines.forEach((line, i) => ctx.fillText(line, x + barW + gap, top + i * lineHeight));
  } else {
    const lines = wrapLines(ctx, text, cw * 0.8);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const padX = cw * 0.018;
    const padY = cw * 0.007;
    const height = lines.length * lineHeight;
    const boxW = widest + padX * 2;
    const boxH = height + padY * 2;
    const left = (cw - boxW) / 2;
    const top = ch - cw * 0.05 - boxH;
    ctx.fillStyle = "rgba(0,0,0,.62)";
    ctx.beginPath();
    ctx.roundRect(left, top, boxW, boxH, cw * 0.008);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    lines.forEach((line, i) => ctx.fillText(line, cw / 2, top + padY + i * lineHeight));
  }
  ctx.restore();
}


/* ------------------------------------------------------------------ */
/* MediaRecorder writes WebM files with no length in the header, so players show an unknown duration. */
/* ------------------------------------------------------------------ */

type Vint = { value: number; length: number; unknown: boolean };

function readVint(bytes: Uint8Array, pos: number, keepMarker: boolean): Vint | null {
  const first = bytes[pos];
  if (first === undefined || first === 0) return null;
  let length = 1;
  let mask = 0x80;
  while (!(first & mask)) { mask >>= 1; length++; }
  let value = keepMarker ? first : first & (mask - 1);
  for (let i = 1; i < length; i++) {
    const next = bytes[pos + i];
    if (next === undefined) return null;
    value = value * 256 + next;
  }
  return { value, length, unknown: !keepMarker && value === Math.pow(2, 7 * length) - 1 };
}

export async function fixWebmDuration(blob: Blob, seconds: number): Promise<Blob> {
  try {
    if (!blob.type.includes("webm") || seconds <= 0) return blob;
    const head = new Uint8Array(await blob.slice(0, 16384).arrayBuffer());
    let pos = 0;
    const ebml = readVint(head, pos, true);
    if (!ebml || ebml.value !== 0x1a45dfa3) return blob;
    pos += ebml.length;
    const ebmlSize = readVint(head, pos, false);
    if (!ebmlSize) return blob;
    pos += ebmlSize.length + ebmlSize.value;
    const segment = readVint(head, pos, true);
    if (!segment || segment.value !== 0x18538067) return blob;
    pos += segment.length;
    const segmentSize = readVint(head, pos, false);
    if (!segmentSize || !segmentSize.unknown) return blob;
    pos += segmentSize.length;

    while (pos < head.length) {
      const id = readVint(head, pos, true);
      const size = id ? readVint(head, pos + id.length, false) : null;
      if (!id || !size || size.unknown) return blob;
      const dataStart = pos + id.length + size.length;
      if (id.value === 0x114d9b74) return blob; // a SeekHead would point at shifted offsets
      if (id.value === 0x1549a966) {
        if (dataStart + size.value > head.length) return blob;
        const info = head.slice(dataStart, dataStart + size.value);
        let scale = 1000000;
        for (let i = 0; i < info.length; ) {
          const childId = readVint(info, i, true);
          const childSize = childId ? readVint(info, i + childId.length, false) : null;
          if (!childId || !childSize) return blob;
          const childStart = i + childId.length + childSize.length;
          if (childId.value === 0x4489) return blob; // already has a duration
          if (childId.value === 0x2ad7b1) {
            let v = 0;
            for (let k = 0; k < childSize.value; k++) v = v * 256 + info[childStart + k];
            scale = v;
          }
          i = childStart + childSize.value;
        }
        const duration = new Uint8Array(11);
        duration.set([0x44, 0x89, 0x88]);
        new DataView(duration.buffer).setFloat64(3, (seconds * 1e9) / scale, false);
        const newLength = info.length + duration.length;
        const header = new Uint8Array([0x15, 0x49, 0xa9, 0x66, 0x10 | ((newLength >>> 24) & 0x0f), (newLength >>> 16) & 0xff, (newLength >>> 8) & 0xff, newLength & 0xff]);
        return new Blob([head.slice(0, pos), header, info, duration, blob.slice(dataStart + size.value)], { type: blob.type });
      }
      pos = dataStart + size.value;
    }
    return blob;
  } catch {
    return blob;
  }
}

/** Renders the timeline to a video file in real time by recording a canvas and the mixed audio. */
export async function exportVideo(options: ExportOptions): Promise<ExportResult> {
  const { project, media, aspect, resolution, fps, format, signal, onProgress, targetSizeMB } = options;
  if (!exportSupported()) throw new Error("This browser cannot record video. Try Chrome, Edge, Firefox or Safari 14.1 or newer.");
  const total = project.clips.reduce((end, c) => Math.max(end, c.start + c.duration), 0);
  if (total <= 0) throw new Error("The timeline is empty. Add a clip first.");

  const { width: cw, height: ch } = frameSize(aspect, resolution);
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create a drawing surface.");
  const chromaCanvas = document.createElement("canvas");

  const audioContext = new AudioContext();
  const destination = audioContext.createMediaStreamDestination();
  const trackById = new Map(project.tracks.map((t) => [t.id, t]));
  const order = new Map(project.tracks.map((t, i) => [t.id, i]));
  const runtimes: Runtime[] = [];
  let captureStream: MediaStream | null = null;
  let activeRecorder: MediaRecorder | null = null;

  const cleanup = () => {
    if (activeRecorder && activeRecorder.state !== "inactive") {
      try { activeRecorder.stop(); } catch { /* Recorder may already be stopping. */ }
    }
    captureStream?.getTracks().forEach((track) => track.stop());
    for (const r of runtimes) {
      r.element?.pause();
      r.element?.removeAttribute("src");
      r.element?.load();
      r.gain?.disconnect();
    }
    void audioContext.close().catch(() => undefined);
  };

  try {
    for (const clip of project.clips) {
      const track = trackById.get(clip.trackId);
      if (!track || track.hidden) continue;
      if (track.kind === "title") continue;
      const item = clip.mediaId ? media.get(clip.mediaId) : undefined;
      if (!item) continue;
      const runtime: Runtime = { clip, track, media: item, playing: false };
      if (item.kind === "image") {
        const image = new Image();
        image.src = item.url;
        runtime.image = image;
      } else {
        const element = document.createElement(item.kind === "video" && track.kind === "video" ? "video" : "audio");
        element.preload = "metadata";
        element.src = item.url;
        element.playbackRate = clip.speed;
        const source = audioContext.createMediaElementSource(element);
        const gain = audioContext.createGain();
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(destination);
        runtime.element = element;
        runtime.gain = gain;
      }
      runtimes.push(runtime);
    }

    onProgress(0.02);
    await audioContext.resume();
    let prepared = 0;
    const preparationTotal = Math.max(1, runtimes.length);
    await Promise.all(
      runtimes.map(async (r) => {
        if (r.image) await waitFor(r.image, ["load", "error"], () => r.image!.complete);
        if (r.element) {
          await waitFor(r.element, ["loadeddata", "error"], () => r.element!.readyState >= 2);
          r.element.currentTime = r.clip.inPoint;
          await waitFor(r.element, ["seeked", "error"], () => false, 1500);
        }
        prepared += 1;
        onProgress(0.02 + (prepared / preparationTotal) * 0.13);
      }),
    );
    onProgress(0.15);
    if (signal.aborted) throw new DOMException("Export cancelled", "AbortError");

    captureStream = new MediaStream([...canvas.captureStream(fps).getVideoTracks(), ...destination.stream.getAudioTracks()]);
    const stream = captureStream;
    const chosen = MIME_CANDIDATES.find((c) => (!format || c.extension === format) && MediaRecorder.isTypeSupported(c.mime)) ?? MIME_CANDIDATES.find((c) => MediaRecorder.isTypeSupported(c.mime)) ?? { mime: "", extension: "webm" };
    const qualityBitrate = Math.round(clamp(resolution, 360, 1440) * resolution * 4.2);
    // Estimate a total bitrate from the requested file size and duration. Reserve
    // 96 kbps for audio; the browser's variable-rate encoder may still exceed or
    // undershoot the target depending on motion, detail, codec and device.
    const requestedTotalBitrate = targetSizeMB && Number.isFinite(targetSizeMB) && targetSizeMB > 0
      ? Math.floor((targetSizeMB * 1024 * 1024 * 8) / total)
      : qualityBitrate + 160000;
    const audioBitrate = targetSizeMB ? 64000 : 160000;
    const videoBitrate = Math.max(80000, Math.min(qualityBitrate, requestedTotalBitrate - audioBitrate));
    activeRecorder = new MediaRecorder(stream, { ...(chosen.mime ? { mimeType: chosen.mime } : {}), videoBitsPerSecond: videoBitrate, audioBitsPerSecond: audioBitrate });
    const recorder = activeRecorder;
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    const stopped = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error("The browser video encoder stopped unexpectedly. Try 480p or WebM."));
    });

    const visuals = runtimes.filter((r) => r.track.kind === "video").sort((a, b) => (order.get(b.track.id) ?? 0) - (order.get(a.track.id) ?? 0));
    const titles = project.clips.filter((c) => {
      const t = trackById.get(c.trackId);
      return t?.kind === "title" && !t.hidden;
    });

    const render = (t: number) => {
      for (const r of runtimes) {
        const { clip, element } = r;
        const active = t >= clip.start && t < clip.start + clip.duration;
        if (!element) continue;
        if (active) {
          const local = clip.inPoint + (t - clip.start) * clip.speed;
          if (!r.playing) {
            element.currentTime = local;
            void element.play().catch(() => undefined);
            r.playing = true;
          } else if (Math.abs(element.currentTime - local) > 0.35) element.currentTime = local;
          if (r.gain) r.gain.gain.value = (r.track.muted ? 0 : 1) * clamp(clip.volume, 0, 1) * fadeFactor(clip, t);
        } else if (r.playing) {
          element.pause();
          r.playing = false;
          if (r.gain) r.gain.gain.value = 0;
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, cw, ch);
      for (const r of visuals) {
        const { clip } = r;
        if (t < clip.start || t >= clip.start + clip.duration) continue;
        const alpha = clip.opacity * fadeFactor(clip, t);
        if (r.image && r.image.naturalWidth) {
          if (clip.chromaKeyEnabled) {
            const keyed = chromaKeySource(r.image, r.image.naturalWidth, r.image.naturalHeight, clip, chromaCanvas);
            if (keyed) drawFitted(ctx, keyed, keyed.width, keyed.height, cw, ch, clip, alpha, t);
          } else drawFitted(ctx, r.image, r.image.naturalWidth, r.image.naturalHeight, cw, ch, clip, alpha, t);
        } else if (r.element instanceof HTMLVideoElement && r.element.readyState >= 2) {
          if (clip.chromaKeyEnabled) {
            const keyed = chromaKeySource(r.element, r.element.videoWidth, r.element.videoHeight, clip, chromaCanvas);
            if (keyed) drawFitted(ctx, keyed, keyed.width, keyed.height, cw, ch, clip, alpha, t);
          } else drawFitted(ctx, r.element, r.element.videoWidth, r.element.videoHeight, cw, ch, clip, alpha, t);
        }
      }
      for (const clip of titles) {
        if (t >= clip.start && t < clip.start + clip.duration) drawTitle(ctx, clip, cw, ch, clip.opacity * fadeFactor(clip, t));
      }
    };

    render(0);
    recorder.start(1000);
    await new Promise<void>((resolve, reject) => {
      const begin = performance.now();
      let frame = 0;
      const tick = (now: number) => {
        if (signal.aborted) return resolve();
        try {
          const t = Math.min((now - begin) / 1000, total);
          render(t);
          onProgress(0.15 + (t / total) * 0.82);
          if (t >= total) return resolve();
          frame = requestAnimationFrame(tick);
        } catch (error) {
          if (frame) cancelAnimationFrame(frame);
          reject(error instanceof Error ? error : new Error("A frame could not be rendered. Check the source media and try again."));
        }
      };
      frame = requestAnimationFrame(tick);
    });
    onProgress(0.98);
    await new Promise((r) => window.setTimeout(r, 300));
    if (recorder.state !== "inactive") recorder.stop();
    await stopped;
    if (signal.aborted) throw new DOMException("Export cancelled", "AbortError");
    const recorded = new Blob(chunks, { type: chosen.mime.split(";")[0] || "video/webm" });
    const blob = await fixWebmDuration(recorded, total);
    onProgress(1);
    return { blob, mime: chosen.mime, extension: chosen.extension };
  } finally {
    cleanup();
  }
}
