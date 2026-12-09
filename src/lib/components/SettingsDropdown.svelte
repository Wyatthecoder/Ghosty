<script>
  import masks from "#lib/assets/masks.js";
  import searchPresets from "#lib/assets/searchPresets.js";
  import themes from "#lib/assets/themes.js";
  import { storage } from "#lib/storage.svelte.js";
  import { clearSiteData, normalizeUrl } from "#lib/utils.js";
  import {
    Ban,
    Check,
    ChevronDown,
    Globe,
    Search,
    Settings,
    ShieldCheck,
    X,
  } from "@lucide/svelte";
  import { slide } from "svelte/transition";
  import Switch from "./ui/Switch.svelte";

  let {
    open = $bindable(false),
    transport = $bindable(""),
    wisp = $bindable(""),
  } = $props();

  let buttonEl = $state();
  let dropdownEl = $state();
  let openSection = $state(null);
  let recordingKey = $state(false);
  let clearedHistory = $state(false);
  let clearedSiteData = $state(false);
  let timeoutId = null;
  let defaultWisp = import.meta.env.VITE_WISP_URL
    ? import.meta.env.VITE_WISP_URL.replace("{host}", location.hostname)
    : `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/wisp/`;

  const activePreset = $derived(
    searchPresets.find((e) => e.url === storage.settings.searchEngine),
  );

  function toggleSection(sec) {
    openSection = openSection === sec ? null : sec;
  }

  function setMask(title, icon) {
    storage.updateSetting("maskTitle", title);
    storage.updateSetting("maskIcon", icon);
  }

  function handlePointerDown(e) {
    if (
      open &&
      buttonEl &&
      !buttonEl.contains(e.target) &&
      !dropdownEl?.contains(e.target)
    ) {
      open = false;
      recordingKey = false;
    }
  }

  function handleKeydown(e) {
    if (recordingKey) {
      e.preventDefault();
      e.stopPropagation();
      const key = e.key === "Escape" || e.key === "Backspace" ? "" : e.key;
      storage.updateSetting("panicKey", key);
      recordingKey = false;
      return;
    }

    const tag = e.target?.tagName;
    if (
      tag !== "INPUT" &&
      tag !== "TEXTAREA" &&
      storage.settings.panicKey &&
      storage.settings.panicURL &&
      e.key === storage.settings.panicKey
    ) {
      window.location.replace(normalizeUrl(storage.settings.panicURL));
    }
  }
  function aboutBlankCloak() {
    const currentURL = window.location.href;
    const win = window.open("about:blank", "_blank");

    if (win) {
      win.document.write(
        `<body style="margin:0"><iframe src="${currentURL}" style="width:100vw;height:100vh;border:none;display:block"></iframe></body>`,
      );
      win.document.close();
    }

    window.location.replace("about:blank");
  }

  function historyToggle(checked) {
    storage.updateSetting("history", checked);

    if (!checked) {
      storage.updateHistory([]);
    }
  }

  function handleResetHistory() {
    storage.updateHistory([]);
    clearedHistory = true;

    if (timeoutId) clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      clearedHistory = false;
    }, 2000);
  }

  function handleClearSiteData() {
    clearSiteData();
    clearedSiteData = true;

    if (timeoutId) clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      clearedSiteData = false;
    }, 2000);
  }
</script>

<svelte:window onpointerdown={handlePointerDown} onkeydown={handleKeydown} />

<div
  class="fixed top-4 left-1/2 z-20 -translate-x-1/2 pointer-events-none"
>
  <button
    bind:this={buttonEl}
    onclick={() => (open = !open)}
    class={"pointer-events-auto group relative flex h-10 items-center gap-2 overflow-hidden rounded-full border border-primary/35 bg-linear-to-r from-primary/20 via-background/85 to-primary/20 px-4 text-sm shadow-lg shadow-primary/15 backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/70 hover:shadow-primary/35 " +
      (open ? "bg-secondary" : "")}
  >
    <span
      class="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full"
    ></span>
    <Settings
      class={"relative transition-transform duration-300 " +
        (open ? "rotate-90" : "group-hover:rotate-90")}
      size="16"
    />
    <span class="relative">Settings</span>
  </button>
</div>

<div
  class={open
    ? "settings-backdrop fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-3 backdrop-blur-md sm:p-6"
    : "hidden"}
>
    <div
      bind:this={dropdownEl}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      class={"pointer-events-auto relative w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-3xl border border-primary/30 bg-linear-to-br from-background via-background to-primary/10 p-5 text-sm shadow-[0_30px_120px_-30px_rgba(0,0,0,0.8)] ring-1 ring-white/10 backdrop-blur-2xl sm:p-7 " +
        (open ? "settings-panel-enter" : "")}
    >
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-primary/15 blur-3xl"
      ></div>
      <div class="relative z-10">
        <header
          class="mb-6 flex items-center gap-4 border-b border-border/80 pb-5"
        >
          <div
            class="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-primary shadow-lg shadow-primary/10"
          >
            <Settings size="22" />
          </div>
          <div class="min-w-0 flex-1">
            <h2 id="settings-title" class="text-xl font-semibold tracking-tight">
              Settings
            </h2>
            <p class="mt-1 text-xs text-muted sm:text-sm">
              Make Ghosty Proxy feel like yours.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onclick={() => (open = false)}
            class="flex size-10 shrink-0 items-center justify-center rounded-xl border border-input bg-input/20 text-muted hover:bg-input/50 hover:text-foreground"
          >
            <X size="18" />
          </button>
        </header>

        <div class="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
          <section class="flex flex-col gap-2 md:col-span-2">
            <div class="flex items-center justify-between">
              <div class="flex flex-col">
                <span class="font-medium">Theme</span>
                <span class="text-xs text-muted">Choose your appearance</span>
              </div>
              <span
                class="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
              >
                {storage.theme}
              </span>
            </div>
            <div class="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {#each themes as theme}
                <button
                  onclick={() => storage.updateTheme(theme.name)}
                  data-active={storage.theme === theme.name}
                  aria-label={`Use ${theme.name} theme`}
                  aria-pressed={storage.theme === theme.name}
                  title={theme.name}
                  class="group flex h-10 items-center justify-center rounded-xl border border-input bg-input/10 transition-colors hover:bg-input/30 data-[active=true]:border-primary/60 data-[active=true]:bg-primary/15"
                >
                  <span
                    class="size-4 rounded-full border border-input transition-transform group-hover:scale-125"
                    style="background-color: {theme.color}"
                  ></span>
                </button>
              {/each}
            </div>
          </section>

      <div class="flex min-w-0 flex-col rounded-2xl border border-border/80 bg-input/10 p-4">
        <div class="flex flex-col mb-2">
          <span>Tab Mask</span>
          <span class="text-xs text-muted">Disguise tab title and favicon</span>
        </div>
        <button
          onclick={() => toggleSection("cloak")}
          class="w-full h-8 shrink-0 px-3 rounded-lg bg-input/30 border border-input flex items-center justify-between cursor-pointer"
        >
          <div class="flex items-center gap-2.5 overflow-hidden">
            {#if storage.settings.maskIcon}
              {#key storage.settings.maskIcon}
                <img
                  src={storage.settings.maskIcon}
                  alt="Cloak Icon"
                  class="size-4 rounded-sm object-contain shrink-0"
                  onerror={(e) => {
                    e.currentTarget.classList.add("hidden");
                    e.currentTarget.nextElementSibling.classList.remove(
                      "hidden",
                    );
                  }}
                />
                <div class="hidden">
                  <Globe size="16" class="text-muted shrink-0" />
                </div>
              {/key}
            {:else if storage.settings.maskTitle}
              <Globe size="16" class="text-muted shrink-0" />
            {:else}
              <Ban size="16" class="text-muted shrink-0" />
            {/if}
            <span class="truncate">{storage.settings.maskTitle || "None"}</span>
          </div>
          <ChevronDown
            size="16"
            class={"text-muted shrink-0 transition-transform duration-200 " +
              (openSection === "cloak" ? "rotate-180" : "")}
          />
        </button>
        {#if openSection === "cloak"}
          <div
            transition:slide={{ duration: 200 }}
            class="overflow-hidden shrink-0"
          >
            <div class="flex flex-col gap-2 pt-2">
              <div class="grid grid-cols-4 gap-1.5">
                <button
                  onclick={() => setMask("", "")}
                  data-active={!storage.settings.maskTitle &&
                    !storage.settings.maskIcon}
                  title="No Mask"
                  class="h-8 rounded-lg border border-input flex items-center justify-center cursor-pointer transition-colors hover:bg-secondary data-[active=true]:bg-input/30"
                >
                  <Ban size="16" class="text-muted" />
                </button>
                {#each masks as mask}
                  <button
                    onclick={() => setMask(mask.title, mask.icon)}
                    data-active={storage.settings.maskTitle === mask.title &&
                      storage.settings.maskIcon === mask.icon}
                    title={mask.title}
                    class="h-8 rounded-lg border border-input flex items-center justify-center cursor-pointer transition-colors hover:bg-secondary data-[active=true]:bg-secondary"
                  >
                    <img
                      src={mask.icon}
                      alt={mask.title}
                      class="size-4 rounded-sm object-contain"
                    />
                  </button>
                {/each}
              </div>
              <div class="flex gap-1.5">
                <input
                  type="text"
                  value={storage.settings.maskTitle}
                  oninput={(e) =>
                    storage.updateSetting("maskTitle", e.target.value)}
                  placeholder="Title"
                  class="w-1/2 h-8 px-2.5 rounded-lg bg-input/30 border border-input outline-none placeholder:text-muted"
                />
                <input
                  type="text"
                  value={storage.settings.maskIcon}
                  oninput={(e) =>
                    storage.updateSetting("maskIcon", e.target.value)}
                  placeholder="Icon URL"
                  class="w-1/2 h-8 px-2.5 rounded-lg bg-input/30 border border-input outline-none placeholder:text-muted"
                />
              </div>
            </div>
          </div>
        {/if}
        </div>

      <div class="flex min-w-0 flex-col rounded-2xl border border-border/80 bg-input/10 p-4">
        <div class="flex flex-col mb-2">
          <span>Search Engine</span>
          <span class="text-xs text-muted">Default search provider</span>
        </div>
        <button
          onclick={() => toggleSection("search")}
          class="w-full h-8 shrink-0 px-2.5 rounded-lg bg-input/30 border border-input flex items-center justify-between cursor-pointer"
        >
          <div class="flex items-center gap-2.5">
            {#if activePreset}
              <img
                src={activePreset.icon}
                alt={activePreset.name}
                class="size-4 rounded-sm object-contain"
              />
            {:else}
              <Search size="16" class="text-muted" />
            {/if}
            <span>
              {activePreset
                ? activePreset.name
                : storage.settings.searchEngine
                  ? "Custom"
                  : "None"}
            </span>
          </div>
          <ChevronDown
            size="16"
            class={"text-muted transition-transform duration-200 " +
              (openSection === "search" ? "rotate-180" : "")}
          />
        </button>
        {#if openSection === "search"}
          <div
            transition:slide={{ duration: 200 }}
            class="overflow-hidden shrink-0"
          >
            <div class="flex flex-col gap-2 pt-2">
              <div class="grid grid-cols-5 gap-1.5">
                {#each searchPresets as engine}
                  <button
                    onclick={() =>
                      storage.updateSetting("searchEngine", engine.url)}
                    title={engine.name}
                    data-active={storage.settings.searchEngine === engine.url}
                    class="h-8 rounded-lg border border-input flex items-center justify-center cursor-pointer transition-colors hover:bg-input/30 data-[active=true]:bg-input/30"
                  >
                    <img
                      src={engine.icon}
                      alt={engine.name}
                      class="size-4 object-contain"
                    />
                  </button>
                {/each}
              </div>
              <input
                type="text"
                bind:value={storage.settings.searchEngine}
                oninput={(e) =>
                  storage.updateSetting("searchEngine", e.target.value)}
                placeholder="Search engine URL with %s as query"
                class="w-full h-8 px-2.5 rounded-lg bg-input/30 border border-input outline-none placeholder:text-muted"
              />
            </div>
          </div>
        {/if}
      </div>

      <div class="flex min-w-0 flex-col gap-2 rounded-2xl border border-border/80 bg-input/10 p-4">
        <div class="flex flex-col">
          <span>Panic Key</span>
          <span class="text-xs text-muted"
            >Emergency keybind & redirect URL</span
          >
        </div>
        <div class="flex gap-1.5">
          <button
            onclick={() => (recordingKey = !recordingKey)}
            class="w-24 h-8 px-2.5 rounded-lg border border-input flex items-center justify-center cursor-pointer shrink-0 outline-0 bg-input/30"
          >
            {#if recordingKey}
              Press key...
            {:else if storage.settings.panicKey}
              {storage.settings.panicKey === " "
                ? "Space"
                : storage.settings.panicKey}
            {:else}
              Set Key
            {/if}
          </button>
          <input
            type="text"
            bind:value={storage.settings.panicURL}
            oninput={(e) => storage.updateSetting("panicURL", e.target.value)}
            placeholder="Panic URL"
            class="flex-1 h-8 px-2.5 rounded-lg bg-input/30 border border-input outline-none placeholder:text-muted"
          />
        </div>
      </div>

      <div class="flex min-w-0 flex-col gap-2 rounded-2xl border border-border/80 bg-input/10 p-4">
        <div class="flex flex-col">
          <span>Transport & Wisp</span>
          <span class="text-xs text-muted">Transport backend and Wisp URL</span>
        </div>
        <div class="flex gap-1.5">
          <div
            class="flex bg-input/30 border border-input rounded-lg h-8 p-1 shrink-0"
          >
            <button
              onclick={() => (
                (transport = "epoxy"),
                storage.updateSetting("transport", "epoxy")
              )}
              class={"px-2 rounded-md transition-colors cursor-pointer " +
                (transport === "epoxy" ? "bg-input" : "")}
            >
              Epoxy
            </button>
            <button
              onclick={() => (
                (transport = "libcurl"),
                storage.updateSetting("transport", transport)
              )}
              class={"px-2 rounded-md transition-colors cursor-pointer " +
                (transport === "libcurl" ? "bg-input" : "")}
            >
              Libcurl
            </button>
          </div>
          <input
            type="text"
            value={wisp === defaultWisp ? "" : wisp}
            oninput={(e) => {
              wisp = e.target.value || defaultWisp;
              storage.updateSetting("wisp", wisp);
            }}
            placeholder={defaultWisp}
            class="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-input/30 border border-input outline-none placeholder:text-muted"
          />
        </div>
      </div>

      <div class="flex min-w-0 flex-col rounded-2xl border border-border/80 bg-input/10 p-4">
        <div class="flex flex-col mb-2">
          <span>Privacy</span>
          <span class="text-xs text-muted">Advanced privacy options</span>
        </div>
        <button
          onclick={() => toggleSection("advanced")}
          class="w-full h-8 shrink-0 px-2.5 rounded-lg bg-input/30 border border-input flex items-center justify-between cursor-pointer"
        >
          <div class="flex items-center gap-2.5">
            <ShieldCheck size="16" class="text-muted" />
            <div class="flex items-center gap-2.5">Privacy Settings</div>
          </div>
          <ChevronDown
            size="16"
            class={"text-muted transition-transform duration-200 " +
              (openSection === "advanced" ? "rotate-180" : "")}
          />
        </button>
        {#if openSection === "advanced"}
          <div
            transition:slide={{ duration: 200 }}
            class="overflow-hidden shrink-0"
          >
            <div class="flex flex-col gap-2 pt-2">
              <div class="flex items-center justify-between gap-4 shrink-0">
                <div class="flex flex-col">
                  <span>Adblock</span>
                  <span class="text-xs text-muted"
                    >Block known dangerous hosts</span
                  >
                </div>
                <Switch
                  aria-label="Adblock"
                  checked={storage.settings.adblock}
                  onchange={(e) =>
                    storage.updateSetting("adblock", e.target.checked)}
                />
              </div>
              <div class="flex items-center justify-between gap-4 shrink-0">
                <div class="flex flex-col">
                  <span>Cache Sites</span>
                  <span class="text-xs text-muted"
                    >Cache website data to the browser</span
                  >
                </div>
                <Switch
                  aria-label="Cache"
                  checked={storage.settings.cache}
                  onchange={(e) =>
                    storage.updateSetting("cache", e.target.checked)}
                />
              </div>
              <div class="flex items-center justify-between gap-4 shrink-0">
                <div class="flex flex-col">
                  <span>History</span>
                  <span class="text-xs text-muted"
                    >Save search history in browser</span
                  >
                </div>
                <Switch
                  aria-label="History"
                  checked={storage.settings.history}
                  onchange={(e) => historyToggle(e.target.checked)}
                />
              </div>
              <div class="flex items-center justify-between gap-4 shrink-0">
                <div class="flex flex-col">
                  <span>about:blank Cloak</span>
                  <span class="text-xs text-muted"
                    >Open in an about:blank window</span
                  >
                </div>
                <button
                  onclick={aboutBlankCloak}
                  class="h-8 px-2.5 rounded-lg border border-input flex items-center justify-center cursor-pointer shrink-0 outline-0 bg-input/30"
                >
                  Open
                </button>
              </div>
              <div class="flex items-center justify-between gap-4 shrink-0">
                <div class="flex flex-col">
                  <span>Clear Data</span>
                  <span class="text-xs text-muted">Delete stored data</span>
                </div>
                <div class="flex gap-1.5">
                  <button
                    onclick={handleResetHistory}
                    class="w-[68.3203px] h-8 px-2.5 rounded-lg border border-input flex items-center justify-center cursor-pointer shrink-0 outline-0 bg-input/30"
                  >
                    {#if clearedHistory}
                      <Check size="15" />
                    {:else}
                      <span>History</span>
                    {/if}
                  </button>
                  <button
                    onclick={handleClearSiteData}
                    class="w-[80.6562px] h-8 px-2.5 rounded-lg border border-input flex items-center justify-center cursor-pointer shrink-0 outline-0 bg-input/30"
                  >
                    {#if clearedSiteData}
                      <Check size="15" />
                    {:else}
                      <span>Site Data</span>
                    {/if}
                  </button>
                </div>
              </div>
            </div>
          </div>
        {/if}
      </div>
      </div>
    </div>
  </div>
  </div>

<style>
  .settings-backdrop {
    animation: settings-backdrop-enter 180ms ease-out both;
  }

  .settings-panel-enter {
    animation: settings-panel-enter 220ms cubic-bezier(0.2, 0.75, 0.25, 1) both;
  }

  @keyframes settings-backdrop-enter {
    from {
      opacity: 0;
    }

    to {
      opacity: 1;
    }
  }

  @keyframes settings-panel-enter {
    from {
      opacity: 0;
      transform: translateY(-10px) scale(0.96);
    }

    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
</style>
