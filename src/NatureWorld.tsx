import { createElement } from "react";
import "./nature-world.css";

type ModelProps = {
  src: string;
  label: string;
  animation?: string;
  className?: string;
  emoji: string;
};

function Model({ src, label, animation = "Idle", className = "", emoji }: ModelProps) {
  return createElement("div", { className: "nature-model-wrap" },
    createElement("span", { className: "nature-model-fallback", "aria-hidden": true }, emoji),
    createElement("model-viewer" as any, {
      class: "nature-model " + className,
      src,
      alt: label,
      "aria-label": label,
      "camera-controls": true,
      "disable-zoom": true,
      "interaction-prompt": "none",
      "auto-rotate": true,
      "rotation-per-second": "12deg",
      "shadow-intensity": "0.8",
      "environment-image": "neutral",
      exposure: "1.15",
      "loading": "lazy",
      "reveal": "auto",
      "animation-name": animation,
      autoplay: true,
      style: { width: "100%", height: "100%", background: "transparent" }
    })
  );
}

const animals = [
  { name: "African lion", src: "https://models.vinish.dev/wildlife/lion.glb", motion: "Idle", tag: "SAVANNA KING", emoji: "🦁" },
  { name: "African elephant", src: "https://models.vinish.dev/wildlife/elephant.glb", motion: "Idle", tag: "GENTLE GIANT", emoji: "🐘" },
  { name: "Giraffe", src: "https://models.vinish.dev/wildlife/giraffe.glb", motion: "Idle", tag: "CANOPY WALKER", emoji: "🦒" },
  { name: "Zebra", src: "https://models.vinish.dev/wildlife/zebra.glb", motion: "Idle", tag: "WILD PATTERNS", emoji: "🦓" },
  { name: "Red fox", src: "https://models.vinish.dev/wildlife/fox.glb", motion: "Idle", tag: "FOREST FRIEND", emoji: "🦊" },
  { name: "Hippopotamus", src: "https://models.vinish.dev/wildlife/hippo.glb", motion: "Idle", tag: "RIVER LIFE", emoji: "🦛" },
];

const instruments = [
  { name: "Acoustic guitar", src: "https://models.vinish.dev/instruments/acoustic-guitar.glb", tag: "STRINGS", emoji: "🎸" },
  { name: "Keyboard", src: "https://models.vinish.dev/instruments/keyboard.glb", tag: "MELODIES", emoji: "🎹" },
  { name: "Drum kit", src: "https://models.vinish.dev/instruments/drum-kit.glb", tag: "RHYTHM", emoji: "🥁" },
  { name: "Microphone on stand", src: "https://models.vinish.dev/instruments/microphone.glb", tag: "VOICE", emoji: "🎤" },
];

export default function NatureWorld() {
  return (
    <div className="nature-world" aria-label="Mediapark nature and music world">
      <section className="nature-forest" aria-labelledby="nature-title">
        <div className="nature-canopy" aria-hidden="true" />
        <div className="nature-mist" aria-hidden="true" />
        <div className="nature-water" aria-hidden="true" />
        <div className="nature-copy">
          <span className="nature-eyebrow">THE WILD SIDE OF CREATIVITY</span>
          <h2 id="nature-title">A whole world<br /><em>comes alive.</em></h2>
          <p>Explore a living world of wildlife, flowing water and music. Every corner has a little wonder.</p>
          <span className="nature-location">✦  THE MEDIAPARK WILD GROVE</span>
        </div>
        <div className="nature-feature-animal nature-lion">
          <Model src="https://models.vinish.dev/wildlife/lion.glb" label="Animated 3D African lion" className="model-lion" emoji="🦁" />
          <span>THE WILD KING</span>
        </div>
        <div className="nature-feature-animal nature-bird">
          <Model src="https://models.vinish.dev/wildlife/elephant.glb" label="Animated 3D African elephant" className="model-elephant" emoji="🐘" />
        </div>
        <div className="nature-leaf leaf-one" aria-hidden="true">🌿</div>
        <div className="nature-leaf leaf-two" aria-hidden="true">🍃</div>
        <div className="nature-fireflies" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <div className="nature-water-label"><span /> FRESH AIR · DEEP ROOTS · BIG IDEAS</div>
      </section>

      <section className="nature-trail" aria-labelledby="wildlife-heading">
        <div className="nature-section-heading">
          <div><span className="nature-eyebrow">MEET THE LOCALS</span><h3 id="wildlife-heading">Wildlife trails</h3><p>Small windows into a big, beautiful world.</p></div>
          <span className="nature-count">06 SPECIES</span>
        </div>
        <div className="nature-animal-grid">
          {animals.map((animal) => <article className="nature-model-card" key={animal.name}>
            <div className="nature-model-stage"><Model src={animal.src} label={"Interactive animated 3D " + animal.name} animation={animal.motion} emoji={animal.emoji} /></div>
            <div className="nature-model-caption"><span>{animal.tag}</span><b>{animal.name}</b></div>
          </article>)}
        </div>
      </section>

      <section className="nature-sound-grove" aria-labelledby="sound-grove-heading">
        <div className="nature-section-heading">
          <div><span className="nature-eyebrow">WHERE NATURE MEETS SOUND</span><h3 id="sound-grove-heading">The sound grove</h3><p>Real 3D instruments, tucked into the green.</p></div>
          <span className="nature-count">04 INSTRUMENTS</span>
        </div>
        <div className="nature-instrument-grid">
          {instruments.map((instrument) => <article className="nature-instrument-card" key={instrument.name}>
            <div className="nature-instrument-stage"><Model src={instrument.src} label={"Interactive 3D " + instrument.name} emoji={instrument.emoji} /></div>
            <div><span>{instrument.tag}</span><b>{instrument.name}</b></div>
          </article>)}
        </div>
        <p className="nature-credit">3D wildlife and instrument models by vinish.dev · CC BY 4.0. Models load as they enter view; animations respect reduced-motion settings.</p>
      </section>
    </div>
  );
}
