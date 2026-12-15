<script>
  import Nav from "#lib/components/Nav.svelte";
  import { onMount } from "svelte";
  import AppDialog from "#lib/components/AppDialog.svelte";
  import AdminPanel from "#lib/components/AdminPanel.svelte";
  import AppsGrid from "#lib/components/AppsGrid.svelte";
  import BrowserFrame from "#lib/components/BrowserFrame.svelte";
  import Head from "#lib/components/Head.svelte";
  import Obfuscate from "#lib/components/Obfuscate.svelte";
  import ProfilePanel from "#lib/components/ProfilePanel.svelte";
  import SearchBar from "#lib/components/SearchBar.svelte";
  import SettingsDropdown from "#lib/components/SettingsDropdown.svelte";
  import { initObsidian } from "#lib/obsidian.js";
  import { storage } from "#lib/storage.svelte.js";
  import { normalizeUrl, isUrl } from "#lib/utils.js";
  import { BookOpen, Gamepad2, LayoutGrid, Plus } from "@lucide/svelte";
  import { fly, scale } from "svelte/transition";

  let ChemicalRuntime = $state(null);
  let runtimeGeneration = $state(0);
  let chemicalLoadError = $state("");
  let chemicalLoadPromise = null;
  let chemical = $state();
  let ready = $state(false);
  let transport = $state(storage.settings.transport);
  let wisp = $state(storage.settings.wisp);

  let showApps = $state(false);
 let activeTab = $state("Chats");
let showAdmin = $state(false);
  function handleGhostyNav(event) {
  activeTab = event.detail;

  showApps = false;
  showSettings = activeTab === "Settings";
  showAdmin = activeTab === "Admin";
  if (activeTab === "" || activeTab === "Chats") {
    frameOpen = false;
  }
}
  let showDailyVerse = $state(false);
  let showSettings = $state(false);
  let searchDropdownOpen = $state(false);
  let frameOpen = $state(false);

  let browserFrame = $state();
  let appDialog = $state();
  let showProfilePrompt = $state(true);
  let dailyVerse = $state();
  let homeTagline = $state("");
  let homeTaglineColor = $state("");
  const homeTaglines = [
    "Lawson The Builder 🛠️",
    "My dog eats Christmas tree Snow 🎄🐶",
    "Fastest proxy since 2067 🚀",
    "I like Pizza 🍕",
    "fastest bottle in the world 🍼",
    "We changed names to Ghosty 👻 insted of Popium",
    "We are a small team of developers 👨‍💻👩‍💻",
    "My dogs names are Noodle, Jimmy Dean and Pancake 🐶",
    "This is the best proxy and helped made by real humans 👨‍💻👩‍💻",
    "Bob the builder is a great show 👷‍♂️",
    "Browse a little differently ✨",
    "The web, with extra whimsy 🌐",
    "Your next adventure starts here 👻",
    "Optimize Site ⚠️🚨... Just kidding 😂",
    "Put the code down and step away slowly.",
  ];
  const homeTaglineColors = [
    "#8be9fd",
    "#a6e3a1",
    "#f9e2af",
    "#f5c2e7",
    "#cba6f7",
    "#fab387",
  ];
  const dailyBibleVerses = [
    { reference: "Psalm 23:1", text: "The LORD is my shepherd; I shall not want." },
    { reference: "Proverbs 3:5", text: "Trust in the LORD with all thine heart; and lean not unto thine own understanding." },
    { reference: "Matthew 5:9", text: "Blessed are the peacemakers: for they shall be called the children of God." },
    { reference: "Philippians 4:13", text: "I can do all things through Christ which strengtheneth me." },
    { reference: "Psalm 46:10", text: "Be still, and know that I am God." },
    { reference: "Isaiah 40:31", text: "They that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles." },
    { reference: "John 14:27", text: "Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you." },
    { reference: "Romans 8:28", text: "All things work together for good to them that love God." },
  ];
  const christmasLightColors = [
    "#e34b4b",
    "#f2c14e",
    "#4caf70",
    "#63a9f2",
    "#e34b4b",
    "#f2c14e",
    "#4caf70",
    "#63a9f2",
    "#e34b4b",
    "#f2c14e",
    "#4caf70",
    "#63a9f2",
    "#e34b4b",
    "#f2c14e",
    "#4caf70",
    "#63a9f2",
    "#e34b4b",
    "#f2c14e",
    "#4caf70",
    "#63a9f2",
    "#e34b4b",
    "#f2c14e",
    "#4caf70",
    "#63a9f2",
    "#e34b4b",
    "#f2c14e",
    "#4caf70",
    "#63a9f2",
    "#e34b4b",
    "#f2c14e",
    "#4caf70",
    "#63a9f2",
  ];

  function toggleDailyVerse() {
    showDailyVerse = !showDailyVerse;
    if (!showDailyVerse) return;

    const today = new Date();
    const dayOfYear = Math.floor(
      (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
        Date.UTC(today.getFullYear(), 0, 1)) /
        86_400_000,
    );
    dailyVerse = dailyBibleVerses[dayOfYear % dailyBibleVerses.length];
    showApps = false;
  }

  function openUrl(targetUrl, saveToHistory = true) {
    showSettings = false;
    showApps = false;
    showDailyVerse = false;
    const target = isUrl(targetUrl) ? normalizeUrl(targetUrl) : targetUrl;
    browserFrame?.navigate(target, saveToHistory);
    void ensureChemicalRuntime();
  }

  function toggleApps() {
    showApps = !showApps;
    showDailyVerse = false;
    if (showApps) void ensureChemicalRuntime();
  }

  function ensureChemicalRuntime() {
    if (ChemicalRuntime) return Promise.resolve();
    if (chemicalLoadPromise) return chemicalLoadPromise;

    chemicalLoadError = "";
    chemicalLoadPromise = import("chemicaljs/Chemical")
      .then(({ default: runtime }) => {
        ChemicalRuntime = runtime;
      })
      .catch((error) => {
        console.error("Failed to load proxy runtime", error);
        chemicalLoadError =
          "The proxy could not start. Check your connection and try again.";
      })
      .finally(() => {
        chemicalLoadPromise = null;
      });

    return chemicalLoadPromise;
  }

  function retryChemicalRuntime() {
    chemicalLoadError = "";
    ready = false;
    chemical = undefined;
    runtimeGeneration += 1;
    void ensureChemicalRuntime();
  }

  $effect(() => {
    initObsidian();
  });
onMount(() => {
  window.addEventListener("ghosty-nav", handleGhostyNav);

  return () => {
    window.removeEventListener("ghosty-nav", handleGhostyNav);
  };
});
  onMount(() => {
    let idleCallbackId;
    let timeoutId;
    const warmProxy = () => {
      void ensureChemicalRuntime();
      void browserFrame?.preload();
    };

    if (window.requestIdleCallback) {
      idleCallbackId = window.requestIdleCallback(warmProxy, { timeout: 1500 });
    } else {
      timeoutId = window.setTimeout(warmProxy, 700);
    }

    return () => {
      if (idleCallbackId !== undefined && window.cancelIdleCallback) {
        window.cancelIdleCallback(idleCallbackId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  });

  onMount(() => {
    const previousTagline = localStorage.getItem("ghosty-tagline-index");
    let taglineIndex = Math.floor(Math.random() * homeTaglines.length);
    if (previousTagline !== null) {
      const previousIndex = Number(previousTagline);
      if (
        Number.isInteger(previousIndex) &&
        previousIndex >= 0 &&
        previousIndex < homeTaglines.length &&
        taglineIndex === previousIndex
      ) {
        taglineIndex = (taglineIndex + 1) % homeTaglines.length;
      }
    }

    homeTagline = homeTaglines[taglineIndex];
    localStorage.setItem("ghosty-tagline-index", String(taglineIndex));

    const previousColor = localStorage.getItem("ghosty-tagline-color-index");
    let colorIndex = Math.floor(Math.random() * homeTaglineColors.length);
    if (previousColor !== null) {
      const previousIndex = Number(previousColor);
      if (
        Number.isInteger(previousIndex) &&
        previousIndex >= 0 &&
        previousIndex < homeTaglineColors.length &&
        colorIndex === previousIndex
      ) {
        colorIndex = (colorIndex + 1) % homeTaglineColors.length;
      }
    }

    homeTaglineColor = homeTaglineColors[colorIndex];
    localStorage.setItem("ghosty-tagline-color-index", String(colorIndex));

  });
</script>

<Head />
<Nav />
{#if ChemicalRuntime}
  {#key runtimeGeneration}
    <ChemicalRuntime
      bind:this={chemical}
      bind:ready
      bind:transport
      bind:wisp
      onerror={(error) => {
        chemicalLoadError =
          error?.message ||
          "The proxy service worker could not start. Refresh and try again.";
      }}
    />
  {/key}
{/if}

{#if !frameOpen}
  <SettingsDropdown
    bind:open={showSettings}
    bind:transport
    bind:wisp
  />
  <ProfilePanel
    prompt={showProfilePrompt}
    onaccount={() => (showProfilePrompt = false)}
    onopen={() => {
      showSettings = false;
      document.getElementById("startup-loader")?.remove();
    }}
  />
  <AdminPanel
  bind:open={showAdmin}
  onopen={() => (showSettings = false)}
/>
{/if}

<AppDialog bind:this={appDialog} />

{#if storage.theme === "Christmas"}
  <div class="christmas-decor" aria-hidden="true">
    <div class="christmas-aurora"></div>
    <svg
      class="christmas-moon"
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="60" cy="60" r="52" fill="url(#moon-fill)" />
      <circle cx="60" cy="60" r="51" stroke="#E5ECF8" stroke-opacity=".7" stroke-width="2" />
      <g fill="#8794AB" fill-opacity=".4" stroke="#71809A" stroke-opacity=".25">
        <ellipse cx="46" cy="34" rx="14" ry="10" />
        <circle cx="72" cy="37" r="7" />
        <ellipse cx="34" cy="60" rx="7" ry="13" transform="rotate(-20 34 60)" />
        <circle cx="68" cy="59" r="12" />
        <ellipse cx="48" cy="77" rx="10" ry="8" />
        <circle cx="81" cy="83" r="6" />
      </g>
      <g stroke="#8996AE" stroke-opacity=".55">
        <circle cx="31" cy="43" r="2" />
        <circle cx="83" cy="48" r="3" />
        <circle cx="60" cy="91" r="2.5" />
        <circle cx="39" cy="92" r="2" />
      </g>
      <defs>
        <radialGradient id="moon-fill" cx="0" cy="0" r="1" gradientTransform="matrix(0 104 -104 0 43 23)" gradientUnits="userSpaceOnUse">
          <stop stop-color="#F4F7FF" />
          <stop offset=".72" stop-color="#CFD8EA" />
          <stop offset="1" stop-color="#8794AB" />
        </radialGradient>
      </defs>
    </svg>
    <svg
      class="christmas-sleigh"
      viewBox="0 0 420 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g stroke="#72583D" stroke-linecap="round" stroke-linejoin="round">
        <path d="M92 57c18-8 29-8 43-5m-43 12c18-5 28-5 43-2" stroke-width="2" />
        <g transform="translate(132 0)">
          <ellipse cx="25" cy="51" rx="22" ry="9" fill="#795B43" stroke-width="2" />
          <path d="m39 49 9-16 2-11 7-4 5 5-4 7-7 1-4 13m-29 13-5 14m16-13 3 13m-24-20-4 15" stroke-width="4" />
          <path d="m51 20-5-8m8 7 1-10m4 10 6-7m-13 9-7 2" stroke-width="2" />
          <circle cx="59" cy="25" r="1" fill="#F7CF68" stroke="none" />
        </g>
        <g transform="translate(208 0) scale(.92)">
          <ellipse cx="25" cy="51" rx="22" ry="9" fill="#795B43" stroke-width="2" />
          <path d="m39 49 9-16 2-11 7-4 5 5-4 7-7 1-4 13m-29 13-5 14m16-13 3 13m-24-20-4 15" stroke-width="4" />
          <path d="m51 20-5-8m8 7 1-10m4 10 6-7m-13 9-7 2" stroke-width="2" />
          <circle cx="59" cy="25" r="1" fill="#F7CF68" stroke="none" />
        </g>
        <g transform="translate(284 0) scale(.84)">
          <ellipse cx="25" cy="51" rx="22" ry="9" fill="#795B43" stroke-width="2" />
          <path d="m39 49 9-16 2-11 7-4 5 5-4 7-7 1-4 13m-29 13-5 14m16-13 3 13m-24-20-4 15" stroke-width="4" />
          <path d="m51 20-5-8m8 7 1-10m4 10 6-7m-13 9-7 2" stroke-width="2" />
          <circle cx="59" cy="25" r="1" fill="#F7CF68" stroke="none" />
        </g>
        <path d="M7 68c17 9 44 8 64 1l14-10-6 15c-16 10-49 14-69 4l-3-10Z" fill="#B72F42" stroke="#E3B451" stroke-width="3" />
        <path d="M17 78c17 8 43 7 62-2m-53 8c18 4 41 2 54-7" stroke="#E3B451" stroke-width="3" />
        <path d="M36 58c-2-12 5-19 15-19 9 0 14 7 13 17l-7 7H40l-4-5Z" fill="#D94A3A" stroke-width="2" />
        <circle cx="48" cy="56" r="7" fill="#F1C49B" stroke-width="1.5" />
        <path d="m36 43 12-10 12 10-2 4H38l-2-4Z" fill="#D94A3A" stroke-width="2" />
        <path d="M47 33c3-5 9-3 10 1l-9 1-1-2Z" fill="#FFF8EC" stroke-width="2" />
      </g>
      <path d="m8 57 2-4 2 4 4 2-4 2-2 4-2-4-4-2 4-2Zm87-9 1.5-3 1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5Z" fill="#F7CF68" />
    </svg>
    <div class="christmas-lights">
      {#each christmasLightColors as color, index}
        <span
          class="christmas-light"
          style={`--light-color: ${color}; --light-delay: ${index * 120}ms`}
        ></span>
      {/each}
    </div>
    <div class="christmas-ornaments">
      <span class="christmas-bauble christmas-bauble--red"></span>
      <span class="christmas-bauble christmas-bauble--green"></span>
      <span class="christmas-bauble christmas-bauble--blue"></span>
      <span class="christmas-bauble christmas-bauble--gold"></span>
    </div>
    <svg
      class="christmas-snowflakes"
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g stroke="#EAF3FF" stroke-linecap="round" stroke-width="3">
        <path d="M62 205v42m-18-32 36 22m0-22-36 22m8-30 10 8 10-8m-20 50 10-8 10 8" />
        <path d="M930 278v48m-21-36 42 24m0-24-42 24m9-34 12 9 12-9m-24 58 12-9 12 9" />
        <path d="M130 430v34m-15-26 30 18m0-18-30 18m6-24 9 7 9-7m-18 40 9-7 9 7" />
        <path d="M865 440v38m-17-29 34 20m0-20-34 20m7-27 10 8 10-8m-20 45 10-8 10 8" />
      </g>
    </svg>
    <div class="christmas-snowbank"></div>
    <svg
      class="christmas-hills"
      viewBox="0 0 1440 240"
      preserveAspectRatio="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="christmas-snow-fill" x1="720" y1="130" x2="720" y2="240" gradientUnits="userSpaceOnUse">
          <stop stop-color="#DCEBFF" />
          <stop offset="1" stop-color="#879BBC" />
        </linearGradient>
      </defs>
      <path d="M0 145c145-35 239-17 353-4 155 18 227-39 377-42 149-3 207 25 337 18 142-8 234-41 373-13v136H0V145Z" fill="#1B2D50" />
      <path d="M0 191c170-27 279-4 431-8 188-5 279-34 434-16 180 20 323-4 575-28v101H0v-49Z" fill="url(#christmas-snow-fill)" />
      <path d="M0 191c170-27 279-4 431-8 188-5 279-34 434-16 180 20 323-4 575-28" stroke="#E8F2FF" stroke-opacity=".65" stroke-width="3" />
      <path d="M0 220c142-18 236 9 364 0s222-24 349-5 238 16 354-2 245-14 373 2v25H0v-20Z" fill="#D6E4F8" fill-opacity=".72" />
      <path d="M0 232c185-15 336 1 496-4 177-6 347 8 506-2s300-5 438 2v12H0v-8Z" fill="#F5F9FF" fill-opacity=".8" />
    </svg>
    <svg
      class="christmas-pines"
      viewBox="0 0 1440 200"
      preserveAspectRatio="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill="#102648">
        <path d="M330 195h-48l28-47h-18l38-62 38 62h-18l28 47h-48v-53h-10v53Z" />
        <path d="M800 195h-38l23-40h-15l30-51 30 51h-15l23 40h-38v-44h-8v44Z" />
        <path d="M1195 195h-50l29-50h-19l40-66 40 66h-19l29 50h-50v-57h-10v57Z" />
      </g>
      <g fill="#EAF3FF">
        <path d="m292 148 38-62 38 62-8 5-30-31-30 31-8-5Zm-30 47h136l-9-13H271l-9 13Z" />
        <path d="m770 155 30-51 30 51-7 5-23-27-23 27-7-5Zm-23 40h106l-8-12h-90l-8 12Z" />
        <path d="m1155 145 40-66 40 66-8 5-32-31-32 31-8-5Zm-31 50h142l-9-13h-124l-9 13Z" />
      </g>
    </svg>
    <div class="christmas-village">
      <svg class="christmas-house christmas-house--small" viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 43 60 10l48 33v49H12V43Z" fill="#263650" stroke="#8FA5C4" stroke-width="2" />
        <path d="m5 45 55-39 55 39-7 6-48-34-48 34-7-6Z" fill="#EAF3FF" />
        <path d="M22 56h18v18H22zM80 56h18v18H80z" fill="#FFC967" />
        <path d="M53 62c0-7 14-7 14 0v30H53V62Z" fill="#F2B84B" />
        <path d="M22 64h18m-9-8v18m49-10h18m-9-8v18" stroke="#FFF1C7" stroke-width="2" />
        <path d="M8 92h104" stroke="#F7FBFF" stroke-width="5" stroke-linecap="round" />
      </svg>
      <svg class="christmas-house" viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 43 60 10l48 33v49H12V43Z" fill="#3B3040" stroke="#A898B8" stroke-width="2" />
        <path d="m5 45 55-39 55 39-7 6-48-34-48 34-7-6Z" fill="#EAF3FF" />
        <path d="M22 56h18v18H22zM80 56h18v18H80z" fill="#FFD478" />
        <path d="M53 62c0-7 14-7 14 0v30H53V62Z" fill="#EFAE50" />
        <path d="M22 64h18m-9-8v18m49-10h18m-9-8v18" stroke="#FFF1C7" stroke-width="2" />
        <path d="M8 92h104" stroke="#F7FBFF" stroke-width="5" stroke-linecap="round" />
      </svg>
      <svg class="christmas-house christmas-house--small" viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 43 60 10l48 33v49H12V43Z" fill="#263D3A" stroke="#8FA5C4" stroke-width="2" />
        <path d="m5 45 55-39 55 39-7 6-48-34-48 34-7-6Z" fill="#EAF3FF" />
        <path d="M22 56h18v18H22zM80 56h18v18H80z" fill="#FFC967" />
        <path d="M53 62c0-7 14-7 14 0v30H53V62Z" fill="#F2B84B" />
        <path d="M22 64h18m-9-8v18m49-10h18m-9-8v18" stroke="#FFF1C7" stroke-width="2" />
        <path d="M8 92h104" stroke="#F7FBFF" stroke-width="5" stroke-linecap="round" />
      </svg>
      <svg class="christmas-house christmas-house--small" viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 43 60 10l48 33v49H12V43Z" fill="#263650" stroke="#8FA5C4" stroke-width="2" />
        <path d="m5 45 55-39 55 39-7 6-48-34-48 34-7-6Z" fill="#EAF3FF" />
        <path d="M22 56h18v18H22zM80 56h18v18H80z" fill="#FFC967" />
        <path d="M53 62c0-7 14-7 14 0v30H53V62Z" fill="#F2B84B" />
        <path d="M22 64h18m-9-8v18m49-10h18m-9-8v18" stroke="#FFF1C7" stroke-width="2" />
        <path d="M8 92h104" stroke="#F7FBFF" stroke-width="5" stroke-linecap="round" />
      </svg>
      <svg class="christmas-house christmas-house--small" viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 43 60 10l48 33v49H12V43Z" fill="#303348" stroke="#A898B8" stroke-width="2" />
        <path d="m5 45 55-39 55 39-7 6-48-34-48 34-7-6Z" fill="#EAF3FF" />
        <path d="M22 56h18v18H22zM80 56h18v18H80z" fill="#FFD478" />
        <path d="M53 62c0-7 14-7 14 0v30H53V62Z" fill="#EFAE50" />
        <path d="M22 64h18m-9-8v18m49-10h18m-9-8v18" stroke="#FFF1C7" stroke-width="2" />
        <path d="M8 92h104" stroke="#F7FBFF" stroke-width="5" stroke-linecap="round" />
      </svg>
    </div>
    <svg
      class="christmas-tree"
      viewBox="0 0 140 168"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="m70 5 6 16h17L79 32l5 17-14-10-14 10 5-17-14-11h17L70 5Z"
        fill="#F7CF68"
        stroke="#FFE9A7"
        stroke-linejoin="round"
        stroke-width="2"
      />
      <path
        d="m70 25-27 34h12L29 88h15l-29 34h38v27h34v-27h38L96 88h15L85 59h12L70 25Z"
        fill="url(#tree-fill)"
        stroke="#78B887"
        stroke-linejoin="round"
        stroke-width="3"
      />
      <path
        d="M53 65c8 10 26 10 34 0M43 94c14 12 40 12 54 0m-68 23c22 13 60 13 82 0"
        stroke="#F7CF68"
        stroke-linecap="round"
        stroke-width="3"
      />
      <path
        d="M61 145h18v23H61z"
        fill="#9A5E3E"
        stroke="#D39A5F"
        stroke-width="2"
      />
      <circle class="christmas-tree-bulb" style="--light-delay: 0ms" cx="54" cy="79" r="4" fill="#FF6B6B" />
      <circle class="christmas-tree-bulb" style="--light-delay: 240ms" cx="83" cy="83" r="4" fill="#75C9FF" />
      <circle class="christmas-tree-bulb" style="--light-delay: 480ms" cx="67" cy="105" r="4" fill="#FF6B6B" />
      <circle class="christmas-tree-bulb" style="--light-delay: 720ms" cx="96" cy="110" r="4" fill="#75C9FF" />
      <circle class="christmas-tree-bulb" style="--light-delay: 960ms" cx="43" cy="112" r="4" fill="#F7CF68" />
      <circle class="christmas-tree-bulb" style="--light-delay: 1200ms" cx="76" cy="70" r="3.5" fill="#F7CF68" />
      <circle class="christmas-tree-bulb" style="--light-delay: 1440ms" cx="51" cy="99" r="3.5" fill="#75C9FF" />
      <circle class="christmas-tree-bulb" style="--light-delay: 1680ms" cx="79" cy="124" r="4" fill="#FF6B6B" />
      <circle class="christmas-tree-bulb" style="--light-delay: 1920ms" cx="108" cy="119" r="3.5" fill="#F7CF68" />
      <circle class="christmas-tree-bulb" style="--light-delay: 120ms" cx="58" cy="48" r="3" fill="#75C9FF" />
      <circle class="christmas-tree-bulb" style="--light-delay: 360ms" cx="82" cy="57" r="3" fill="#FF6B6B" />
      <circle class="christmas-tree-bulb" style="--light-delay: 600ms" cx="45" cy="72" r="3" fill="#F7CF68" />
      <circle class="christmas-tree-bulb" style="--light-delay: 840ms" cx="98" cy="91" r="3" fill="#FF6B6B" />
      <circle class="christmas-tree-bulb" style="--light-delay: 1080ms" cx="39" cy="96" r="3" fill="#75C9FF" />
      <circle class="christmas-tree-bulb" style="--light-delay: 1320ms" cx="101" cy="105" r="3" fill="#F7CF68" />
      <circle class="christmas-tree-bulb" style="--light-delay: 1560ms" cx="35" cy="124" r="3" fill="#FF6B6B" />
      <circle class="christmas-tree-bulb" style="--light-delay: 1800ms" cx="99" cy="132" r="3" fill="#75C9FF" />
      <path d="m60 87 2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4Zm28 15 1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5 1.5-3Z" fill="#FFF2BD" />
      <defs>
        <linearGradient
          id="tree-fill"
          x1="25"
          y1="30"
          x2="116"
          y2="145"
          gradientUnits="userSpaceOnUse"
        >
          <stop stop-color="#2E9B62" />
          <stop offset="1" stop-color="#105638" />
        </linearGradient>
      </defs>
    </svg>
    <svg
      class="christmas-people"
      viewBox="0 0 540 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g stroke="#18243A" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
        <circle cx="25" cy="42" r="10" fill="#E8B891" />
        <path d="M15 39c0-15 20-16 21 0H15Z" fill="#D94A3A" />
        <path d="M12 64c0-7 6-12 13-12s13 5 13 12v25H12V64Z" fill="#D94A3A" />
        <path d="m13 62-8 15m33-15 8 14M18 90l-2 17m16-17 3 17" stroke-width="5" />
        <path d="M12 62c8 5 19 5 27 0" stroke="#F7CF68" stroke-width="4" />

        <g transform="translate(210 0)">
          <circle cx="91" cy="47" r="9" fill="#F1C49B" />
          <path d="M81 43c2-13 18-14 21 0H81Z" fill="#4B78BA" />
          <path d="M77 68c0-7 6-12 14-12s14 5 14 12v22H77V68Z" fill="#4B78BA" />
          <path d="m78 66-8 13m35-13 8 13m-29 12-2 17m17-17 3 17" stroke-width="5" />
          <path d="M79 65c7 5 17 5 25 0" stroke="#E95B4D" stroke-width="4" />
        </g>

        <g transform="translate(110 0)">
          <circle cx="251" cy="43" r="10" fill="#E8B891" />
          <path d="M241 40c1-14 19-16 21 0H241Z" fill="#347A55" />
          <path d="M238 65c0-7 6-12 13-12s13 5 13 12v24h-26V65Z" fill="#347A55" />
          <path d="m239 63-8 14m33-14 8 14m-29 12-2 17m17-17 3 17" stroke-width="5" />
          <path d="M239 63c8 5 18 5 26 0" stroke="#F7CF68" stroke-width="4" />
        </g>

        <g transform="translate(400 0)">
          <circle cx="25" cy="42" r="10" fill="#E8B891" />
          <path d="M15 39c0-15 20-16 21 0H15Z" fill="#C64F82" />
          <path d="M12 64c0-7 6-12 13-12s13 5 13 12v25H12V64Z" fill="#D9A638" />
          <path d="m13 62-8 15m33-15 8 14M18 90l-2 17m16-17 3 17" stroke-width="5" />
          <path d="M12 62c8 5 19 5 27 0" stroke="#5CBAA0" stroke-width="4" />
        </g>

        <g transform="translate(480 0)">
          <circle cx="25" cy="42" r="10" fill="#F1C49B" />
          <path d="M15 39c0-15 20-16 21 0H15Z" fill="#4B78BA" />
          <path d="M12 64c0-7 6-12 13-12s13 5 13 12v25H12V64Z" fill="#7658A6" />
          <path d="m13 62-8 15m33-15 8 14M18 90l-2 17m16-17 3 17" stroke-width="5" />
          <path d="M12 62c8 5 19 5 27 0" stroke="#F7CF68" stroke-width="4" />
        </g>
      </g>
    </svg>
    <svg
      class="christmas-snowman"
      viewBox="0 0 100 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="50" cy="111" r="32" fill="#EAF3FF" stroke="#9EB4D2" stroke-width="3" />
      <circle cx="50" cy="63" r="23" fill="#F5F9FF" stroke="#AFC2DD" stroke-width="3" />
      <circle cx="43" cy="59" r="2.5" fill="#1B2D50" />
      <circle cx="58" cy="59" r="2.5" fill="#1B2D50" />
      <path d="m48 66 18 5-18 5v-10Z" fill="#F28C45" />
      <path d="M36 49c5-7 23-8 29 0" stroke="#1B2D50" stroke-width="4" stroke-linecap="round" />
      <circle cx="50" cy="96" r="3" fill="#30415E" />
      <circle cx="50" cy="111" r="3" fill="#30415E" />
      <circle cx="50" cy="126" r="3" fill="#30415E" />
      <path d="M29 43h42l-5-9H34l-5 9Z" fill="#D94A3A" />
      <path d="M38 20h24l5 14H33l5-14Z" fill="#D94A3A" />
      <path d="M35 37h31" stroke="#F7CF68" stroke-width="3" />
      <path d="m27 98-16-12m62 12 16-12" stroke="#72583D" stroke-linecap="round" stroke-width="4" />
      <path d="M8 84h12m-5-6v12m62-6h12m-6-6v12" stroke="#72583D" stroke-linecap="round" stroke-width="2" />
      <path d="M28 142c13 4 31 4 44 0" stroke="#FFF" stroke-linecap="round" stroke-width="4" />
    </svg>
    <div class="christmas-presents">
      <svg
        class="christmas-present christmas-present--small"
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M10 37h60v36H10z" fill="#D94A3A" />
        <path d="M6 29h68v13H6z" fill="#F06A55" />
        <path d="M34 29h12v44H34z" fill="#F7CF68" />
        <path d="M34 29C15 29 18 7 31 13c6 3 8 16 9 16m6 0c19 0 16-22 3-16-6 3-8 16-9 16" stroke="#F7CF68" stroke-width="6" stroke-linecap="round" />
        <path d="M10 37h60v36H10z" stroke="#FFB2A5" stroke-width="2" />
      </svg>
      <svg
        class="christmas-present christmas-present--large"
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M9 35h62v39H9z" fill="#28794E" />
        <path d="M5 27h70v14H5z" fill="#3D9B64" />
        <path d="M34 27h12v47H34z" fill="#E95B4D" />
        <path d="M34 27C15 27 18 6 31 12c6 3 8 15 9 15m6 0c19 0 16-21 3-15-6 3-8 15-9 15" stroke="#E95B4D" stroke-width="6" stroke-linecap="round" />
        <path d="M9 35h62v39H9z" stroke="#8BD2A2" stroke-width="2" />
      </svg>
      <svg
        class="christmas-present christmas-present--medium"
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M10 37h60v36H10z" fill="#397DB8" />
        <path d="M6 29h68v13H6z" fill="#5A9BD0" />
        <path d="M34 29h12v44H34z" fill="#F7CF68" />
        <path
          d="M34 29C15 29 18 7 31 13c6 3 8 16 9 16m6 0c19 0 16-22 3-16-6 3-8 16-9 16"
          stroke="#F7CF68"
          stroke-width="6"
          stroke-linecap="round"
        />
        <path d="M10 37h60v36H10z" stroke="#A8D8FF" stroke-width="2" />
      </svg>
      <svg
        class="christmas-present christmas-present--tiny"
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M10 37h60v36H10z" fill="#A64C78" />
        <path d="M6 29h68v13H6z" fill="#C86D96" />
        <path d="M34 29h12v44H34z" fill="#F7CF68" />
        <path
          d="M34 29C15 29 18 7 31 13c6 3 8 16 9 16m6 0c19 0 16-22 3-16-6 3-8 16-9 16"
          stroke="#F7CF68"
          stroke-width="6"
          stroke-linecap="round"
        />
        <path d="M10 37h60v36H10z" stroke="#F3B1CF" stroke-width="2" />
      </svg>
    </div>
  </div>
{/if}

<div class="route-content-enter relative z-1 w-full h-full flex flex-col items-center justify-center">
  <div class="relative -translate-y-2 flex flex-col items-center">
    <div class="flex flex-col gap-4 items-center">
      <div class="home-content-enter -translate-y-2 flex flex-col items-center gap-1">
        <h1 class="font-semibold text-4xl tracking-wide text-primary">
          Ghosty Proxy
        </h1>
        <p
          class="text-lg font-medium transition-colors duration-500 sm:text-xl"
          style:color={homeTaglineColor}
        >
          {homeTagline}
        </p>
      </div>

      <div class="home-content-enter home-search-enter">
        <SearchBar
          {chemical}
          {ready}
          onfocusinput={() => {
            showApps = false;
            showDailyVerse = false;
            showSettings = false;
            void ensureChemicalRuntime();
          }}
          bind:dropdownOpen={searchDropdownOpen}
          onsearch={(target) => openUrl(target, true)}
        />
      </div>
    </div>

    {#if !searchDropdownOpen}
      <div
        class="home-content-enter home-actions-enter absolute top-full inset-x-0 pt-4 z-20 flex justify-center pointer-events-none"
      >
        <div class="relative flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
          <button
            onclick={() => openUrl("https://playobsidian.com/library", false)}
            class="h-7 px-2.5 py-0.5 text-[0.8rem] rounded-full border border-input flex items-center cursor-pointer gap-1 transition-colors hover:bg-secondary"
          >
            <Gamepad2 size="14" />
            <Obfuscate text="Games" />
          </button>

          <button
            type="button"
            aria-expanded={showDailyVerse}
            aria-controls="daily-bible-verse"
            onclick={toggleDailyVerse}
            class="h-7 px-2.5 py-0.5 text-[0.8rem] rounded-full border border-input flex items-center cursor-pointer gap-1 transition-colors hover:bg-secondary"
          >
            <BookOpen size="14" />
            <span>Daily Bible Verse</span>
          </button>

          <button
            onclick={() => {
              toggleApps();
            }}
            class={"h-7 px-2.5 py-0.5 text-[0.8rem] rounded-full border border-input flex items-center cursor-pointer gap-1 transition-colors hover:bg-secondary " +
              (showApps ? "bg-secondary" : "")}
          >
            <LayoutGrid
              class={"transition-colors " +
                (showApps ? "fill-current" : "fill-transparent")}
              size="14"
            />
            <span>Apps</span>
          </button>

          {#if showApps}
            <button
              type="button"
              aria-label="Add App"
              disabled={storage.apps.length >= 12}
              onclick={() => appDialog?.openAdd()}
              transition:scale={{ duration: 150, start: 0.6 }}
              class="absolute left-full ml-2 size-7 rounded-full border border-input flex items-center justify-center cursor-pointer transition-colors hover:bg-secondary disabled:opacity-50 disabled:cursor-default disabled:hover:bg-transparent outline-none"
            >
              <Plus size="14" />
            </button>
          {/if}
        </div>
        {#if showDailyVerse}
          <section
            id="daily-bible-verse"
            aria-live="polite"
            in:fly={{ y: -8, duration: 180 }}
            out:fly={{ y: -5, duration: 120 }}
            class="mt-3 w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-input bg-card/95 p-4 text-center shadow-xl backdrop-blur-md pointer-events-auto"
          >
            <h2 class="text-sm font-semibold text-primary">Daily Bible Verse</h2>
            <p class="mt-2 text-sm leading-relaxed text-foreground">
              “{dailyVerse.text}”
            </p>
            <p class="mt-2 text-xs text-muted">
              {dailyVerse.reference} · King James Version
            </p>
          </section>
        {/if}
      </div>
    {/if}

    {#if showApps}
      <AppsGrid
        instantHide={searchDropdownOpen}
        onopenapp={(targetUrl) => openUrl(targetUrl, false)}
        oneditapp={(app) => appDialog?.openEdit(app)}
      />
    {/if}
  </div>
</div>

<BrowserFrame
  bind:this={browserFrame}
  bind:chemical
  bind:ready
  bind:open={frameOpen}
  proxyError={chemicalLoadError}
  onretry={retryChemicalRuntime}
/>

<style>
  .christmas-decor {
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;
    --christmas-ground: clamp(3.5rem, 9vh, 5rem);
  }

  .christmas-aurora {
    position: absolute;
    top: 5vh;
    left: -15%;
    width: 130%;
    height: 52vh;
    background:
      radial-gradient(ellipse at 22% 42%, rgb(48 201 173 / 25%), transparent 45%),
      radial-gradient(ellipse at 67% 24%, rgb(84 129 235 / 23%), transparent 48%),
      radial-gradient(ellipse at 48% 70%, rgb(42 159 175 / 18%), transparent 52%),
      radial-gradient(ellipse at 86% 54%, rgb(116 96 220 / 14%), transparent 42%);
    filter: blur(24px);
    opacity: 0.9;
    mix-blend-mode: screen;
    animation: christmas-aurora-drift 18s ease-in-out infinite alternate;
  }

  .christmas-decor::before,
  .christmas-decor::after {
    position: absolute;
    content: "";
  }

  .christmas-decor::before {
    top: -100vh;
    left: 0;
    right: 0;
    height: 200vh;
    background-image:
      radial-gradient(circle, rgb(255 255 255 / 85%) 1px, transparent 1.8px),
      radial-gradient(circle, rgb(221 241 255 / 70%) 1.5px, transparent 2.3px),
      radial-gradient(circle, rgb(255 255 255 / 55%) 1px, transparent 1.7px),
      radial-gradient(circle, rgb(136 190 255 / 65%) 1.5px, transparent 2px),
      radial-gradient(circle, rgb(255 255 255 / 42%) 2px, transparent 2.8px);
    background-size: 97px 113px, 163px 181px, 251px 219px, 311px 293px, 419px 367px;
    background-position: 13px 17px, 61px 89px, 106px 43px, 37px 151px, 211px 73px;
    animation: christmas-snowfall 14s linear infinite;
    opacity: 0.62;
  }

  .christmas-decor::after {
    right: -15%;
    bottom: -28vh;
    left: -15%;
    height: 60vh;
    border-radius: 50%;
    background: radial-gradient(
      ellipse,
      rgb(92 137 207 / 20%) 0%,
      rgb(47 76 129 / 10%) 42%,
      transparent 72%
    );
    filter: blur(20px);
  }

  .christmas-sleigh {
    position: absolute;
    top: 0;
    left: -100%;
    width: clamp(14rem, 24vw, 22rem);
    height: auto;
    filter: drop-shadow(0 0 0.5rem rgb(255 218 120 / 30%));
    animation: christmas-sleigh-flight 30s ease-in-out infinite;
  }

  .christmas-moon {
    position: absolute;
    top: -1.5rem;
    right: clamp(1rem, 10vw, 12rem);
    width: clamp(7rem, 12vw, 10rem);
    height: auto;
    filter: drop-shadow(0 0 1.5rem rgb(203 218 255 / 55%));
  }

  .christmas-ornaments {
    position: absolute;
    top: 3.5rem;
    left: 0;
    width: 100%;
    height: clamp(8rem, 22vh, 12rem);
  }

  .christmas-bauble {
    position: absolute;
    top: var(--ornament-top);
    left: var(--ornament-left);
    width: clamp(1.25rem, 2vw, 2rem);
    aspect-ratio: 1;
    border: 2px solid rgb(255 255 255 / 55%);
    border-radius: 50%;
    transform-origin: top center;
    animation: christmas-bauble-sway 4.5s ease-in-out infinite alternate;
    background: radial-gradient(
      circle at 30% 25%,
      rgb(255 255 255 / 90%) 0%,
      var(--bauble-color) 28%,
      color-mix(in srgb, var(--bauble-color) 65%, #07152f) 100%
    );
    box-shadow:
      inset -0.25rem -0.3rem 0.4rem rgb(0 0 0 / 25%),
      0 0 1rem color-mix(in srgb, var(--bauble-color) 65%, transparent);
  }

  .christmas-bauble::before {
    position: absolute;
    bottom: 100%;
    left: 50%;
    width: 2px;
    height: var(--ornament-top);
    background: linear-gradient(#90A4C1, #D3DEEE);
    content: "";
    transform: translateX(-50%);
  }

  .christmas-bauble::after {
    position: absolute;
    top: -0.35rem;
    left: 50%;
    width: 0.45rem;
    height: 0.35rem;
    border: 1px solid #D3DEEE;
    border-radius: 0.15rem 0.15rem 0 0;
    background: #A7B8CF;
    content: "";
    transform: translateX(-50%);
  }

  .christmas-bauble--red {
    --ornament-left: 9%;
    --ornament-top: 5.5rem;
    --bauble-color: #D94A3A;
  }

  .christmas-bauble--green {
    --ornament-left: 23%;
    --ornament-top: 7rem;
    --bauble-color: #3D9B64;
  }

  .christmas-bauble--blue {
    --ornament-left: 77%;
    --ornament-top: 7rem;
    --bauble-color: #4B78BA;
  }

  .christmas-bauble--gold {
    --ornament-left: 91%;
    --ornament-top: 5.5rem;
    --bauble-color: #D9A638;
  }

  .christmas-snowflakes {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0.68;
    animation: christmas-float 5s ease-in-out infinite;
  }

  .christmas-lights {
    position: absolute;
    top: 4.5rem;
    left: 3%;
    right: 3%;
    display: flex;
    justify-content: space-between;
  }

  .christmas-lights::before {
    position: absolute;
    top: 0.25rem;
    left: 0;
    right: 0;
    height: 1rem;
    border-top: 2px solid #7186a8;
    border-radius: 50% 50% 0 0;
    content: "";
  }

  .christmas-light {
    position: relative;
    z-index: 1;
    width: 0.7rem;
    height: 0.9rem;
    margin-top: 0.3rem;
    border-radius: 0.25rem 0.25rem 50% 50%;
    background: var(--light-color);
    box-shadow: 0 0 0.7rem var(--light-color);
    animation: christmas-twinkle 1.8s ease-in-out var(--light-delay) infinite
      alternate;
  }

  .christmas-light::before {
    position: absolute;
    top: -0.3rem;
    left: 50%;
    width: 2px;
    height: 0.35rem;
    background: #7186a8;
    content: "";
  }

  .christmas-snowbank {
    position: absolute;
    right: -5%;
    bottom: 0;
    left: -5%;
    height: 2rem;
    border-radius: 50% 50% 0 0;
    background: linear-gradient(180deg, #f3fbff 0%, #cde7dc 100%);
    filter: blur(2px);
    opacity: 0.16;
  }

  .christmas-hills {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    width: 100%;
    height: clamp(7rem, 22vh, 13rem);
  }

  .christmas-pines {
    position: absolute;
    right: 0;
    bottom: 1.25rem;
    left: 0;
    width: 100%;
    height: clamp(6rem, 17vh, 10rem);
  }

  .christmas-village {
    position: absolute;
    right: 5%;
    bottom: 1.25rem;
    left: 5%;
    display: flex;
    align-items: flex-end;
    justify-content: space-evenly;
  }

  .christmas-house {
    width: clamp(4rem, 8vw, 7rem);
    height: auto;
    filter: drop-shadow(0 0 0.6rem rgb(0 0 0 / 25%));
  }

  .christmas-house--small {
    width: clamp(3.25rem, 6vw, 5rem);
  }

  .christmas-tree,
  .christmas-presents {
    position: absolute;
    bottom: var(--christmas-ground);
    filter: drop-shadow(0 0 0.8rem rgb(0 0 0 / 25%));
    animation: christmas-float 3.5s ease-in-out infinite;
  }

  .christmas-tree {
    left: clamp(1rem, 5vw, 4rem);
    width: auto;
    height: clamp(10rem, 28vh, 16rem);
    animation: none;
  }

  .christmas-tree-bulb {
    animation: christmas-twinkle 1.8s ease-in-out var(--light-delay) infinite
      alternate;
  }

  .christmas-people {
    position: absolute;
    bottom: var(--christmas-ground);
    left: clamp(0.5rem, 3vw, 3rem);
    width: clamp(20rem, 34vw, 30rem);
    height: auto;
    filter: drop-shadow(0 0 0.6rem rgb(0 0 0 / 30%));
  }

  .christmas-snowman {
    position: absolute;
    right: clamp(8rem, 19vw, 18rem);
    bottom: var(--christmas-ground);
    width: clamp(4.5rem, 7vw, 6.5rem);
    height: auto;
    filter: drop-shadow(0 0 0.6rem rgb(0 0 0 / 25%));
  }

  .christmas-presents {
    right: clamp(1rem, 6vw, 5rem);
    display: flex;
    align-items: flex-end;
    gap: 0.2rem;
  }

  .christmas-present {
    height: auto;
    overflow: visible;
  }

  .christmas-present--small {
    width: clamp(2.25rem, 4vw, 3.25rem);
    transform: rotate(-7deg);
  }

  .christmas-present--large {
    width: clamp(2.75rem, 5vw, 4rem);
    transform: rotate(5deg);
  }

  .christmas-present--medium {
    width: clamp(2.5rem, 4.5vw, 3.5rem);
    transform: rotate(-4deg);
  }

  .christmas-present--tiny {
    width: clamp(2rem, 3.5vw, 2.75rem);
    transform: rotate(7deg);
  }

  @keyframes christmas-snowfall {
    to {
      transform: translate3d(12px, 50%, 0);
    }
  }

  @keyframes christmas-sleigh-flight {
    0% {
      top: 8vh;
      left: -100%;
      transform: rotate(-6deg) scale(0.85);
    }

    18% {
      top: 28vh;
      left: 12%;
      transform: rotate(4deg) scale(1);
    }

    38% {
      top: 58vh;
      left: 62%;
      transform: rotate(-5deg) scale(0.92);
    }

    60% {
      top: 16vh;
      left: 38%;
      transform: rotate(5deg) scale(1.04);
    }

    80% {
      top: 66vh;
      left: 88%;
      transform: rotate(-3deg) scale(0.9);
    }

    100% {
      top: 8vh;
      left: 100%;
      transform: rotate(4deg) scale(0.85);
    }
  }

  @keyframes christmas-aurora-drift {
    from {
      transform: translate3d(-2%, 0, 0) scaleY(0.9);
    }

    to {
      transform: translate3d(2%, 0.5rem, 0) scaleY(1.08);
    }
  }

  @keyframes christmas-twinkle {
    from {
      opacity: 0.6;
      filter: brightness(0.85);
    }

    to {
      opacity: 1;
      filter: brightness(1.4);
    }
  }

  @keyframes christmas-float {
    50% {
      transform: translateY(-0.45rem);
      filter: drop-shadow(0 0 1.2rem rgb(255 218 120 / 30%));
    }
  }

  @keyframes christmas-bauble-sway {
    from { transform: rotate(-3deg); }
    to { transform: rotate(3deg); }
  }

  @media (max-width: 640px) {
    .christmas-light {
      width: 0.55rem;
      height: 0.7rem;
    }

    .christmas-tree,
    .christmas-presents {
      bottom: var(--christmas-ground);
    }

    .christmas-tree {
      height: clamp(9rem, 25vh, 13rem);
    }

    .christmas-light {
      width: 0.4rem;
      height: 0.6rem;
    }

    .christmas-people {
      width: clamp(18rem, 95vw, 22rem);
    }

    .christmas-snowman {
      right: 1rem;
      width: 3.75rem;
    }

    .christmas-presents {
      right: 5rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .christmas-decor::before,
    .christmas-aurora,
    .christmas-sleigh,
    .christmas-light,
    .christmas-snowflakes,
    .christmas-tree-bulb,
    .christmas-tree,
    .christmas-bauble,
    .christmas-presents {
      animation: none;
    }
  }
</style>
