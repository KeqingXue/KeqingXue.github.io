"use strict";

const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
let zh = new URLSearchParams(location.search).get("lang") === "zh";
const localize = (english, chinese) => zh ? chinese : english;

// Keep the English markup in place for browsers that don't run JavaScript.
const translations = all("[data-zh]").map(element => {
  const original = Array.from(element.childNodes);
  const translated = document.createTextNode(element.dataset.zh);
  return () => element.replaceChildren(...(zh ? [translated] : original));
});
const groups = all("[data-zh-label]").map(group => [group, group.label]);
const menu = one(".menu");
const navigation = one("nav");
function showMenu(open) {
  navigation.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.addEventListener("click", () => showMenu(!navigation.classList.contains("open")));
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && navigation.classList.contains("open")) {
    showMenu(false);
    menu.focus();
  }
});
const navItems = all("nav a").map(anchor => [anchor, one(anchor.hash)]);
function highlightSection() {
  const atEnd = window.innerHeight + window.scrollY >= document.body.scrollHeight - 4;
  const visible = navItems.filter(([, section]) => section.getBoundingClientRect().top <= 130);
  const end = atEnd ? navItems.at(-1) : visible.at(-1) || navItems[0];
  for (const item of navItems) {
    if (item === end) item[0].setAttribute("aria-current", "location");
    else item[0].removeAttribute("aria-current");
  }
}
window.addEventListener("scroll", highlightSection, {passive:true});
window.addEventListener("resize", highlightSection);
highlightSection();

const art = one(".art");
const motion = one(".motion");
const illustration = createBalance(one("#scale"), one(".stable"), one(".plastic"));
const control = one("#scale-reliability");
const controlValue = one('output[for="scale-reliability"]');
const methodControl = one("#reliability");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduceMotion.matches;
let inView = true;
let frame = 0;
let previousTime = 0;
let settling = false;
let reliability = control.valueAsNumber / 100;

// Alternate between learning, an even balance and retention. Every transition
// starts at the current setting, so pressing Play after a drag never jumps.
const sequence = [.88, .5, .12, .5];
let phase = 0;
let from = reliability;
let progress = 0;
function advance(dt) {
  progress += dt;
  const duration = 2.25;
  const fraction = Math.min(1, progress / duration);
  const eased = fraction * fraction * (3 - 2 * fraction);
  reliability = from + (sequence[phase] - from) * eased;
  if (progress > duration + .85) {
    from = reliability;
    progress = 0;
    phase = (phase + 1) % sequence.length;
  }
}
function updateWeights() {
  const percent = Math.round(reliability * 100);
  control.value = percent;
  controlValue.value = (percent / 100).toFixed(2);
  if (methodControl.valueAsNumber !== percent) {
    methodControl.value = percent;
    renderWeights(percent);
  }
}
function animate(stamp) {
  if (stamp - previousTime < 1000 / 45) {
    frame = requestAnimationFrame(animate);
    return;
  }
  const dt = Math.min((stamp - previousTime) / 1000, .06);
  previousTime = stamp;
  if (!paused) {
    advance(dt);
    updateWeights();
  }
  settling = illustration.step(reliability, dt);
  if (!paused || settling) frame = requestAnimationFrame(animate);
}
function updateMotion() {
  cancelAnimationFrame(frame);
  const label = paused ? localize("Play animation","播放动画") : localize("Pause animation","暂停动画");
  motion.setAttribute("aria-label", label);
  motion.title = label;
  motion.querySelector("use").setAttribute("href", paused ? "#play" : "#pause");
  if (inView && !document.hidden && (!paused || settling)) {
    previousTime = performance.now();
    frame = requestAnimationFrame(animate);
  }
}
function setReliability(value) {
  paused = true;
  from = reliability = value / 100;
  progress = 0;
  phase = value > 50 ? 2 : 0;
  updateWeights();
  settling = illustration.step(reliability, 0, reduceMotion.matches || !inView);
  updateMotion();
}
function renderWeights(percent) {
  one("#source-weight").textContent = (100 - percent) + "%";
  one("#target-weight").textContent = percent + "%";
  one(".balance").style.setProperty("--weight", (100 - percent) + "%");
  one('output[for="reliability"]').value = (percent / 100).toFixed(2);
}
control.addEventListener("input", () => setReliability(control.valueAsNumber));
methodControl.addEventListener("input", () => {
  renderWeights(methodControl.valueAsNumber);
  setReliability(methodControl.valueAsNumber);
});
illustration.resize(reliability);
illustration.step(reliability, 0, true);
new ResizeObserver(() => illustration.resize(reliability)).observe(one("#scale"));
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  updateMotion();
}).observe(art);
motion.addEventListener("click", () => {
  paused = !paused;
  if (paused) settling = false;
  updateMotion();
});
reduceMotion.addEventListener("change", () => {
  paused = reduceMotion.matches;
  settling = false;
  updateMotion();
});
document.addEventListener("visibilitychange", updateMotion);

const steps = all(".step");
for (const step of steps) {
  step.querySelector("button").addEventListener("click", () => {
    for (const item of steps) {
      const active = item === step;
      const control = item.querySelector("button");
      item.classList.toggle("active", active);
      control.setAttribute("aria-expanded", String(active));
      item.querySelector(".step-copy").hidden = !active;
      document.getElementById(control.getAttribute("aria-controls")).hidden = !active;
    }
    if (window.innerWidth <= 820) {
      one(".demo").scrollIntoView({block:"nearest",behavior:reduceMotion.matches ? "instant" : "smooth"});
    }
  });
}
function bindSlider(id, update) {
  const input = document.getElementById(id);
  const display = one('output[for="' + id + '"]');
  const render = () => { display.value = update(input.valueAsNumber); };
  input.addEventListener("input", render);
  render();
}
const prior = [.60, .15, .17, .06, .02];
const current = [.30, .25, .37, .06, .02];
const priorBars = prior.map(value => {
  const column = document.createElement("div");
  const before = document.createElement("i");
  const after = document.createElement("i");
  before.style.height = (value / .6 * 100) + "%";
  column.append(before, after);
  one(".prior-bars").append(column);
  return after;
});
bindSlider("batch-quality", value => {
  const step = .5 * value / 100;
  priorBars.forEach((bar, i) => {
    const updated = prior[i] + step * (current[i] - prior[i]);
    bar.style.height = (updated / .6 * 100) + "%";
  });
  return (value / 100).toFixed(2);
});
const sensitivities = [32, 76, 47, 18, 93, 27, 65, 38, 84, 58, 23, 70];
const sortedScores = [...sensitivities].sort((a, b) => a - b);
const maskBars = sensitivities.map(score => {
  const bar = document.createElement("i");
  bar.style.height = score + "%";
  one(".mask-bars").append(bar);
  return bar;
});
bindSlider("budget", value => {
  maskBars.forEach((bar, i) => bar.classList.toggle("selected", sensitivities[i] <= sortedScores[value - 1]));
  return value + " / " + maskBars.length;
});

// Table 2. Each pair is [Accuracy, Macro-F1]. Published overall means come first,
// followed by MESSIDOR, MMAC, FIVES, SICAPv2, Skin, NCT-CRC, NIH-LT and Covid.
const scores = {
  "Source": [[36.70,33.67],[55.14,58.24],[35.35,25.15],[67.50,66.14],[23.49,19.60],[22.80,18.81],[38.69,35.47],[21.75,20.23],[28.85,25.75]],
  "TENT": [[23.84,16.75],[60,47.35],[34.88,21.39],[30.63,26.66],[24.95,19.77],[3.26,.42],[4.64,1.02],[12.28,9.03],[20.09,8.36]],
  "CoTTA": [[21.50,10.47],[33.14,18.64],[32.09,10.26],[27.50,20.96],[22.31,16.26],[12.28,1.42],[10.47,3.62],[3.86,.89],[30.36,11.74]],
  "RoTTA": [[38.26,34.46],[60.57,58.51],[35.35,26.01],[67.50,66.14],[23.54,19.64],[22.52,18.72],[38.69,35.46],[22,18.98],[35.91,32.24]],
  "SAR": [[31.65,26.05],[58,47.51],[34.88,20.54],[31.87,28.77],[23.07,19.75],[21.33,17.93],[41.55,36.56],[13.33,10.66],[29.18,26.69]],
  "TPT": [[25.37,8.66],[57.26,15.90],[32.56,9.82],[25.62,12.33],[30.35,11.64],[9.58,1.20],[10.32,2.12],[4.56,.49],[32.73,15.80]],
  "VTE": [[24.09,7.96],[58.40,14.75],[31.62,11.68],[25,10],[30.35,11.64],[3.30,.40],[8.51,3.07],[5.26,.53],[30.30,11.63]],
  "BCA": [[26.37,20.37],[65.43,49.79],[34.88,25.73],[35.62,28.94],[.28,11.63],[4.23,1.35],[7.19,6.55],[12.63,6.33],[50.67,32.63]],
  "BatCLIP": [[27.32,19.43],[57.71,45.85],[34.88,20.61],[28.72,25.17],[37.08,13.56],[4.46,3.35],[11.43,6.73],[11.58,11.49],[32.67,28.69]],
  "StatA": [[40.32,35.12],[59.14,56.94],[35.81,27.87],[71.25,70.12],[34.72,12.89],[24.01,25.69],[64.90,56.31],[20,19.13],[12.70,12.03]],
  "O-TPT": [[36.69,33.65],[55.14,58.24],[35.35,25.15],[67.50,66.14],[23.49,19.60],[22.81,18.02],[38.69,35.47],[21.75,20.83],[28.82,25.72]],
  "DOTA": [[38.36,35.60],[56.28,58.73],[36.28,29],[69.37,68.55],[21.88,18.96],[28.10,25.32],[43.05,37.27],[23.16,20.93],[28.76,26.02]],
  "TNT": [[29.92,22.02],[69.42,61.31],[33.49,19.05],[27.50,14.75],[25.04,17.60],[7.43,3.79],[27.56,26.04],[14.43,13.51],[34.48,20.14]],
  "SynerTTA": [[48.83,41.31],[72.57,65.47],[36.81,27.95],[73.18,71.93],[37.97,19.98],[33.38,27.78],[42.90,38.52],[22.81,20.97],[71.03,57.85]]
};
const dataset = one("#dataset");
const metricButtons = all(".segmented button");
const showAll = one("#all-methods");
let metric = 0;
let expanded = false;
function plot() {
  const results = Object.entries(scores).map(([method, values]) =>
    ({method, value:values[dataset.selectedIndex][metric]})
  ).sort((a, b) => b.value - a.value);
  const chart = one(".chart");
  const leading = results.filter(item => !["SynerTTA","Source"].includes(item.method)).slice(0,3);
  const visible = expanded ? results : results.filter(item =>
    item.method === "SynerTTA" || item.method === "Source" || leading.includes(item)
  );
  const rows = visible.map(({method, value}) => {
    const row = document.createElement("div");
    row.className = method === "SynerTTA" ? "chart-row ours" : "chart-row";
    const name = document.createElement("b");
    name.textContent = method;
    const track = document.createElement("div");
    track.className = "bar";
    const bar = document.createElement("i");
    bar.style.width = value + "%";
    track.append(bar);
    const label = document.createElement("span");
    label.textContent = value.toFixed(2) + "%";
    row.append(name, track, label);
    return row;
  });
  chart.replaceChildren(...rows);
  showAll.textContent = expanded ? localize("Show fewer methods","收起对比") : localize("Show all 14 methods","查看全部 14 种方法");
  showAll.setAttribute("aria-expanded", String(expanded));
}
metricButtons.forEach((button, index) => button.addEventListener("click", () => {
  if (metric === index) return;
  metric = index;
  metricButtons.forEach(other => other.setAttribute("aria-pressed", String(other === button)));
  plot();
}));
dataset.addEventListener("change", plot);
showAll.addEventListener("click", () => {
  expanded = !expanded;
  plot();
  if (!expanded) one(".chart-controls").scrollIntoView({block:"start"});
});

const reference = one("#bibtex");
const viewButton = one("#show-reference");
const copyLabel = one("#copy-reference span");
let copiedTimer;
function renderCitation() {
  viewButton.textContent = reference.hidden ? localize("View BibTeX","查看 BibTeX") : localize("Hide BibTeX","收起 BibTeX");
  viewButton.setAttribute("aria-expanded", String(!reference.hidden));
  copyLabel.textContent = localize("Copy BibTeX","复制 BibTeX");
}
viewButton.addEventListener("click", () => {
  reference.hidden = !reference.hidden;
  renderCitation();
  if (!reference.hidden) reference.scrollIntoView({block:"nearest"});
});
one("#copy-reference").addEventListener("click", async () => {
  clearTimeout(copiedTimer);
  try {
    await navigator.clipboard.writeText(reference.textContent);
    copyLabel.textContent = localize("Copied","已复制");
  } catch {
    reference.hidden = false;
    renderCitation();
    const range = document.createRange();
    range.selectNodeContents(reference);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const copied = document.execCommand("copy");
    copyLabel.textContent = copied ? localize("Copied","已复制") : localize("Select and copy","请手动复制");
    if (!copied) reference.focus();
  }
  copiedTimer = setTimeout(renderCitation, 2200);
});

function renderLanguage() {
  const activeDataset = dataset.selectedIndex;
  document.documentElement.lang = zh ? "zh-CN" : "en";
  const homePath = location.protocol === "file:" ? "../index.html" : "../";
  all("[data-home]").forEach(link => { link.href = homePath + (zh ? "?lang=zh" : ""); });
  document.title = localize("SynerTTA — Balancing stability and plasticity · ICLR 2027","SynerTTA · 在稳定与可塑之间，找到动态平衡 · ICLR 2027");
  translations.forEach(translate => translate());
  for (const [group, label] of groups) group.label = zh ? group.dataset.zhLabel : label;
  dataset.selectedIndex = activeDataset;
  dataset.setAttribute("aria-label",localize("Dataset","数据集"));
  one(".language span").textContent = localize("中文","English");
  one(".language").setAttribute("aria-label",localize("切换到中文","Switch to English"));
  navigation.setAttribute("aria-label",localize("Main","主导航"));
  menu.setAttribute("aria-label",localize("Menu","菜单"));
  art.setAttribute("aria-label",localize("Stability and plasticity","稳定性与可塑性"));
  one(".segmented").setAttribute("aria-label",localize("Metric","评价指标"));
  plot();
  renderCitation();
  updateMotion();
  highlightSection();
}
one(".language").addEventListener("click", () => {
  zh = !zh;
  const url = new URL(location.href);
  if (zh) url.searchParams.set("lang", "zh");
  else url.searchParams.delete("lang");
  if (location.protocol !== "file:") history.replaceState(null, "", url);
  renderLanguage();
});
renderLanguage();
