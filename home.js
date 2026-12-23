"use strict";

const menu = document.querySelector(".menu");
const nav = document.querySelector("#nav");
const language = document.querySelector(".language");
const copyEmail = document.querySelector(".copy");
const feedback = document.querySelector(".feedback");
const links = [...nav.querySelectorAll("a")];
const sections = links.map(link => document.querySelector(link.hash));
const translations = [...document.querySelectorAll("[data-zh]")].map(element => ({
  element,
  english: element.textContent,
}));
const projectLinks = [...document.querySelectorAll("[data-project]")].map(link => ({
  link,
  path: link.getAttribute("href"),
}));

function setMenu(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});
document.querySelector("header").addEventListener("focusout", event => {
  if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false);
});

function updateActiveSection() {
  const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
  const visible = sections.findLastIndex(section => section.getBoundingClientRect().top < 155);
  let active = Math.max(0, visible);
  if (atBottom) {
    const requested = sections.findIndex(section => "#" + section.id === location.hash);
    active = requested > visible && sections[requested].getBoundingClientRect().top < innerHeight
      ? requested : links.length - 1;
  }
  links.forEach((link, index) => {
    if (index === active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll", updateActiveSection, { passive: true });
window.addEventListener("resize", updateActiveSection);
window.addEventListener("hashchange", updateActiveSection);
document.addEventListener("toggle", updateActiveSection, true);

let chinese = new URLSearchParams(location.search).get("lang") === "zh";
function renderLanguage() {
  document.documentElement.lang = chinese ? "zh-CN" : "en";
  document.title = chinese ? "Keqing Xue · 医学人工智能研究" : "Keqing Xue · Medical AI Research";
  translations.forEach(({ element, english }) => {
    element.textContent = chinese ? element.dataset.zh : english;
  });
  nav.setAttribute("aria-label", chinese ? "主导航" : "Main");
  menu.setAttribute("aria-label", chinese ? "菜单" : "Menu");
  language.setAttribute("aria-label", chinese ? "Switch to English" : "切换至中文");
  language.querySelector("span").textContent = chinese ? "English" : "中文";
  copyEmail.setAttribute("aria-label", chinese ? "复制邮箱地址" : "Copy email address");
  feedback.textContent = "";
  projectLinks.forEach(({ link, path }) => {
    const [directory, hash] = path.split("#");
    const page = location.protocol === "file:" ? directory + "index.html" : directory;
    link.href = page + (chinese ? "?lang=zh" : "") + (hash ? "#" + hash : "");
  });
  updateActiveSection();
}
language.addEventListener("click", () => {
  chinese = !chinese;
  const url = new URL(location.href);
  if (chinese) url.searchParams.set("lang", "zh");
  else url.searchParams.delete("lang");
  if (location.protocol !== "file:") history.replaceState(null, "", url);
  renderLanguage();
});
renderLanguage();

let feedbackTimer;
copyEmail.addEventListener("click", async () => {
  const address = document.querySelector(".address a");
  clearTimeout(feedbackTimer);
  try {
    await navigator.clipboard.writeText(address.textContent);
    feedback.textContent = chinese ? "已复制" : "Copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = chinese ? "已选中，请复制" : "Selected for copying";
  }
  feedbackTimer = setTimeout(() => { feedback.textContent = ""; }, 2500);
});
