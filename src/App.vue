<template>
  <div id="wrapper">
    <header id="header">
      <div class="logo">
        <img src="/YuKongA.webp" alt="YuKongA" width="342" height="342" decoding="async" />
      </div>
      <div class="content">
        <div class="inner">
          <h1>YuKongA</h1>
        </div>
      </div>
      <nav aria-label="Links">
        <ul>
          <li v-for="link in links" :key="link.href">
            <a :href="link.href"><span>{{ link.label }}</span></a>
          </li>
        </ul>
      </nav>
    </header>

    <footer id="footer">
      <p class="copyright">
        Copyright &copy; {{ currentYear }} YuKongA
      </p>
    </footer>
  </div>

  <div id="bg" :style="bgStyle"></div>
</template>

<script setup>
import { onBeforeUnmount, onMounted } from "vue";

const links = [
  { href: "https://github.com/YuKongA/", label: "GitHub" },
  { href: "https://t.me/YuKongA13579/", label: "Telegram" },
  { href: "https://ifdian.net/a/YuKongA/", label: "afdian" },
  { href: "https://font.yukonga.top/", label: "Font Test" },
  { href: "https://icon.yukonga.top/", label: "HQ ICON" },
  { href: "https://compose-miuix-ui.github.io/miuix/", label: "Miuix" },
];

const bgs = ["1.webp", "2.webp", "3.webp", "4.webp", "5.webp"];
const currentBg = bgs[Math.floor(Math.random() * bgs.length)];
const bgUrl = new URL(`${import.meta.env.BASE_URL}${currentBg}`, document.baseURI).href;
const bgStyle = { "--bg-image": `url("${bgUrl}")` };
const currentYear = new Date().getFullYear();

const bgImage = new Image();
bgImage.src = bgUrl;

let timerId;
let rafId;

onMounted(() => {
  let revealed = false;

  const reveal = () => {
    if (revealed) return;
    revealed = true;
    clearTimeout(timerId);
    bgImage.onload = null;
    bgImage.onerror = null;
    rafId = requestAnimationFrame(() => {
      document.body.classList.remove("is-preload");
    });
  };

  if (bgImage.complete) {
    reveal();
  } else {
    bgImage.onload = reveal;
    bgImage.onerror = reveal;
    timerId = setTimeout(reveal, 800);
  }
});

onBeforeUnmount(() => {
  clearTimeout(timerId);
  cancelAnimationFrame(rafId);
  bgImage.onload = null;
  bgImage.onerror = null;
});
</script>
