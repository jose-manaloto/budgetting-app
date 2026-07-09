const FIREWORK_HUES = [38, 148, 173, 199, 341, 45];

function getFireworkScale() {
  if (typeof window === "undefined") {
    return 2;
  }

  return Math.max(1.8, Math.min(window.innerWidth, window.innerHeight) / 200);
}

const bursts = Array.from({ length: 7 }, (_, index) => ({
  x: 10 + ((index * 39) % 80),
  y: 12 + ((index * 27) % 56),
  delay: index * 260,
  hue: FIREWORK_HUES[index % FIREWORK_HUES.length],
  particles: 28 + (index % 3) * 6,
  distance: 1 + (index % 4) * 0.18
}));

export function launchFireworks() {
  if (typeof document === "undefined") {
    return;
  }

  const scale = getFireworkScale();
  const layer = document.createElement("div");
  layer.className = "fireworks-layer";
  layer.style.setProperty("--firework-scale", scale.toFixed(2));
  layer.setAttribute("aria-hidden", "true");

  let cleanupDelay = 0;

  for (const burst of bursts) {
    const burstElement = document.createElement("div");
    burstElement.className = "firework-burst";
    burstElement.style.setProperty("--burst-x", `${burst.x}%`);
    burstElement.style.setProperty("--burst-y", `${burst.y}%`);

    const flash = document.createElement("span");
    flash.className = "firework-flash";
    flash.style.setProperty("--firework-delay", `${burst.delay}ms`);
    flash.style.setProperty("--firework-color", `hsl(${burst.hue} 90% 64%)`);
    burstElement.append(flash);

    const duration = 1150 + (burst.particles % 4) * 120;
    cleanupDelay = Math.max(cleanupDelay, burst.delay + duration);
    const baseDistance = (118 + burst.distance * 72) * scale;

    for (let particleIndex = 0; particleIndex < burst.particles; particleIndex += 1) {
      const angle = (particleIndex / burst.particles) * Math.PI * 2 + burst.hue / 180;
      const ring = particleIndex % 5 === 0 ? 1.35 : 1;
      const distance = baseDistance * ring * (0.82 + (particleIndex % 4) * 0.08);
      const particle = document.createElement("span");
      particle.className = `firework-particle ${ring > 1 ? "firework-particle--outer" : ""}`.trim();
      particle.style.setProperty("--firework-tx", `${Math.cos(angle) * distance}px`);
      particle.style.setProperty("--firework-ty", `${Math.sin(angle) * distance}px`);
      particle.style.setProperty("--firework-delay", `${burst.delay + (particleIndex % 3) * 35}ms`);
      particle.style.setProperty("--firework-duration", `${duration}ms`);
      particle.style.setProperty("--firework-color", `hsl(${burst.hue + (particleIndex % 3) * 10} 84% 66%)`);
      burstElement.append(particle);
    }

    layer.append(burstElement);
  }

  document.body.append(layer);

  window.setTimeout(() => {
    layer.remove();
  }, cleanupDelay + 300);
}
