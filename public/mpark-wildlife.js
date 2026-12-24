(() => {
  const animals = [
    { id: "parrot", label: "African wildlife bird", emoji: "🦜", src: "https://models.vinish.dev/wildlife/giraffe.glb", className: "mpark-animal-parrot" },
    { id: "deer", label: "African lion", emoji: "🦁", src: "https://models.vinish.dev/wildlife/lion.glb", className: "mpark-animal-deer" },
    { id: "squirrel", label: "Red fox", emoji: "🦊", src: "https://models.vinish.dev/wildlife/fox.glb", className: "mpark-animal-squirrel" },
    { id: "elephant", label: "African elephant", emoji: "🐘", src: "https://models.vinish.dev/wildlife/elephant.glb", className: "mpark-animal-elephant" },
    { id: "zebra", label: "Zebra", emoji: "🦓", src: "https://models.vinish.dev/wildlife/zebra.glb", className: "mpark-animal-zebra" }
  ];

  function mount() {
    const dashboard = document.querySelector(".mobile-dashboard");
    if (!dashboard || dashboard.querySelector(".mpark-wildlife-layer")) return;
    const layer = document.createElement("div");
    layer.className = "mpark-wildlife-layer";
    layer.setAttribute("aria-hidden", "true");

    animals.forEach((animal) => {
      const wrap = document.createElement("span");
      wrap.className = "mpark-animal " + animal.className;
      const fallback = document.createElement("span");
      fallback.className = "mpark-animal-fallback";
      fallback.textContent = animal.emoji;
      const model = document.createElement("model-viewer");
      model.className = "mpark-animal-model";
      model.setAttribute("src", animal.src);
      model.setAttribute("alt", "");
      model.setAttribute("loading", "lazy");
      model.setAttribute("reveal", "auto");
      model.setAttribute("disable-zoom", "");
      model.setAttribute("interaction-prompt", "none");
      model.setAttribute("auto-rotate", "");
      model.setAttribute("rotation-per-second", "10deg");
      model.setAttribute("shadow-intensity", "0.9");
      model.setAttribute("environment-image", "neutral");
      model.setAttribute("exposure", "1.15");
      model.addEventListener("load", () => { fallback.hidden = true; }, { once: true });
      model.addEventListener("error", () => { model.hidden = true; }, { once: true });
      wrap.append(fallback, model);
      layer.append(wrap);
    });
    dashboard.prepend(layer);
  }

  const start = () => {
    mount();
    const observer = new MutationObserver(mount);
    observer.observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();