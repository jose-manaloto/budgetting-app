const confettiPieces = Array.from({ length: 48 }, (_, index) => ({
  left: (index * 37) % 100,
  delay: (index % 12) * 60,
  duration: 1700 + (index % 7) * 130,
  hue: [38, 148, 173, 199, 341][index % 5],
  drift: ((index % 9) - 4) * 16
}));

export function launchConfetti() {
  if (typeof document === "undefined") {
    return;
  }

  const layer = document.createElement("div");
  layer.className = "confetti-layer";
  layer.setAttribute("aria-hidden", "true");

  for (const piece of confettiPieces) {
    const element = document.createElement("span");
    element.className = "confetti-piece";
    element.style.setProperty("--confetti-left", `${piece.left}%`);
    element.style.setProperty("--confetti-delay", `${piece.delay}ms`);
    element.style.setProperty("--confetti-duration", `${piece.duration}ms`);
    element.style.setProperty("--confetti-color", `hsl(${piece.hue} 75% 56%)`);
    element.style.setProperty("--confetti-drift", `${piece.drift}px`);
    layer.append(element);
  }

  document.body.append(layer);

  const cleanupDelay = Math.max(...confettiPieces.map((piece) => piece.delay + piece.duration)) + 100;
  window.setTimeout(() => {
    layer.remove();
  }, cleanupDelay);
}
