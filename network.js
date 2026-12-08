const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = document.querySelector("#network");
const control = document.querySelector(".motion");
const context = canvas.getContext("2d");
const nodes = [
  { x: 112, y: 54, label: "ISP 1", kind: "uplink" },
  { x: 368, y: 54, label: "ISP 2", kind: "uplink" },
  { x: 240, y: 144, label: "Edge firewall", kind: "firewall" },
  { x: 240, y: 237, label: "Core switch", kind: "switch" },
  { x: 81, y: 337, label: "Office", kind: "endpoint" },
  { x: 240, y: 337, label: "Wi-Fi", kind: "endpoint" },
  { x: 399, y: 337, label: "CCTV", kind: "endpoint" }
];
const routes = [
  [[112, 74], [112, 100], [240, 100], [240, 124]],
  [[368, 74], [368, 100], [240, 100], [240, 124]],
  [[240, 164], [240, 217]],
  [[240, 257], [240, 285], [81, 285], [81, 317]],
  [[240, 257], [240, 317]],
  [[240, 257], [240, 285], [399, 285], [399, 317]]
].map(points => ({
  points,
  lengths: points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]))
}));

const themeToggle = document.querySelector(".theme-toggle");
const simulation = document.querySelector(".simulation");
const failoverControl = document.querySelector(".failover-control");
const simulationStatus = document.querySelector(".simulation-status");
let failedOver = false;
let light = false;
let savedTheme;
try { savedTheme = localStorage.getItem("najam-theme"); } catch {}
light = savedTheme === "light";

let paused = motionPreference.matches;
let frame = 0;
let inView = true;
let tick = 0;
let previousTime = null;

function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  const density = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(width * density));
  canvas.height = Math.max(1, Math.round(height * density));
  context.setTransform(canvas.width / 480, 0, 0, canvas.height / 400, 0, 0);
  draw();
}

function draw() {
  context.clearRect(0, 0, 480, 400);
  context.fillStyle = light ? "#17665230" : "#8ae6bd24";
  for (let x = 0; x < 480; x += 20) {
    for (let y = 0; y < 400; y += 20) context.fillRect(x, y, 1, 1);
  }

  routes.forEach(({ points, lengths }, index) => {
    context.beginPath();
    points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
    const isInactive = index === (failedOver ? 0 : 1);
    context.strokeStyle = isInactive ? (light ? "#728780" : "#647b73") : (light ? "#28755d" : "#66c6a4aa");
    context.setLineDash(isInactive ? [4, 4] : []);
    context.lineWidth = 1.35;
    context.stroke();
    context.setLineDash([]);
    if (isInactive) return;

    const total = lengths.reduce((sum, length) => sum + length, 0);
    let distance = ((tick / (2350 + index * 140) + index * .179) % 1) * total;
    let segment = 0;
    while (segment < lengths.length - 1 && distance > lengths[segment]) {
      distance -= lengths[segment];
      segment++;
    }
    const [x1, y1] = points[segment];
    const [x2, y2] = points[segment + 1];
    const progress = distance / lengths[segment];
    context.beginPath();
    context.arc(x1 + (x2 - x1) * progress, y1 + (y2 - y1) * progress, 3.3, 0, Math.PI * 2);
    context.fillStyle = light ? "#027257" : "#a3ffdc";
    context.shadowColor = "#81ffc9";
    context.shadowBlur = 13;
    context.fill();
    context.shadowBlur = 0;
  });

  nodes.forEach(({ x, y, label, kind }) => {
    const central = kind === "firewall" || kind === "switch";
    const width = central ? 144 : 100;
    context.beginPath();
    context.roundRect(x - width / 2, y - 20, width, 40, 7);
    context.fillStyle = light ? (central ? "#c1ebdc" : "#f1fbf7") : (central ? "#204639" : "#132625");
    context.strokeStyle = light ? "#387961" : (central ? "#82f2c0" : "#4e8777");
    context.lineWidth = 1.4;
    context.fill();
    context.stroke();
    context.fillStyle = light ? "#123b30" : (central ? "#defff0" : "#bfe7da");
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = (central ? "600 " : "") + "15px Consolas, monospace";
    context.fillText(label, x, y + 1);
  });
}

function animate(time) {
  if (previousTime !== null) tick += Math.min(time - previousTime, 48);
  previousTime = time;
  draw();
  frame = requestAnimationFrame(animate);
}

function syncAnimation() {
  if (!paused && inView && !document.hidden) {
    if (!frame) frame = requestAnimationFrame(animate);
  } else {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = null;
  }
  control.textContent = paused ? "Resume animation" : "Pause animation";
  document.documentElement.classList.toggle("motion-paused", paused);
}

function applyTheme() {
  document.documentElement.dataset.theme = light ? "light" : "dark";
  themeToggle.textContent = light ? "Dark theme" : "Light theme";
  if (context) draw();
}

themeToggle.hidden = false;
applyTheme();
themeToggle.addEventListener("click", () => {
  light = !light;
  try { localStorage.setItem("najam-theme", light ? "light" : "dark"); } catch {}
  applyTheme();
});

if (context) {
  simulation.hidden = false;
  failoverControl.addEventListener("click", () => {
    failedOver = !failedOver;
    simulationStatus.textContent = failedOver
      ? "ISP 1 offline. Traffic rerouted through ISP 2."
      : "ISP 1 active. ISP 2 on standby.";
    failoverControl.textContent = failedOver ? "Restore ISP 1" : "Simulate ISP 1 outage";
    draw();
  });
  control.hidden = false;
  resize();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncAnimation();
  }).observe(canvas);
  control.addEventListener("click", () => {
    paused = !paused;
    syncAnimation();
  });
  motionPreference.addEventListener("change", event => {
    paused = event.matches;
    syncAnimation();
  });
  document.addEventListener("visibilitychange", syncAnimation);
  syncAnimation();
}

if ("IntersectionObserver" in window && !motionPreference.matches) {
  document.documentElement.classList.add("has-motion");
  const reveal = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("visible");
      reveal.unobserve(entry.target);
    });
  }, { threshold: .1 });
  document.querySelectorAll(".reveal").forEach(element => reveal.observe(element));
}
