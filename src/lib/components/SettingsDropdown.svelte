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
    Eye,
    Keyboard,
    Palette,
    Radio,
    Search,
    Settings,
    Sparkles,
    ShieldCheck,
    X,
  } from "@lucide/svelte";
  import { fade, fly, slide } from "svelte/transition";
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

  $effect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  });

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

    if (e.key === "Escape" && open) {
      open = false;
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
  class="fixed top-4 right-4 z-50 flex flex-col items-end pointer-events-none"
>
  <button
    bind:this={buttonEl}
    aria-expanded={open}
    onclick={() => (open = !open)}
    class={"settings-trigger pointer-events-auto h-9 px-2.5 text-sm rounded-full border border-input flex items-center cursor-pointer gap-1.5 transition-colors hover:bg-secondary " +
      (open ? "is-open bg-secondary" : "")}
  >
    <Settings
      class={"transition-transform duration-300 " + (open ? "rotate-90" : "")}
      size="16"
    />
    <span>Settings</span>
  </button>

  {#if open}
    <div
      class="settings-overlay fixed inset-0 z-40 grid place-items-center bg-black/60 p-0 backdrop-blur-sm pointer-events-auto sm:p-5"
      in:fade={{ duration: 150 }}
      out:fade={{ duration: 120 }}
    >
      <div
        bind:this={dropdownEl}
        in:fly={{ y: 12, duration: 200 }}
        out:fade={{ duration: 120 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        class="settings-panel pointer-events-auto h-full w-full max-w-3xl overflow-y-auto flex flex-col gap-3 rounded-none p-4 text-sm border border-border backdrop-blur-xl sm:max-h-[min(92dvh,60rem)] sm:rounded-2xl sm:p-6"
      >
        <div class="settings-header flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <span class="settings-emblem flex size-10 items-center justify-center rounded-xl">
              <Sparkles size="19" />
            </span>
            <div class="flex flex-col">
              <span class="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Personalize</span>
              <span id="settings-title" class="text-xl font-semibold tracking-wide">Settings</span>
              <span class="text-xs text-muted">Make Ghosty Proxy yours</span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onclick={() => (open = false)}
            class="settings-close flex size-8 items-center justify-center rounded-lg border border-input cursor-pointer transition-colors"
          >
            <X size="16" />
          </button>
        </div>

      <div class="settings-section flex flex-col gap-2 shrink-0">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="settings-section-icon"><Palette size="15" /></span>
            <div class="flex flex-col">
              <span class="font-medium">Theme</span>
              <span class="text-xs text-muted">Choose your color palette</span>
            </div>
          </div>
          <span class="theme-name text-xs">{storage.theme}</span>
        </div>
        <div class="grid grid-cols-4 gap-1.5">
          {#each themes as theme}
            <button
              onclick={() => storage.updateTheme(theme.name)}
              data-active={storage.theme === theme.name}
              title={theme.name}
              aria-label={`Use ${theme.name} theme`}
              aria-pressed={storage.theme === theme.name}
              class="theme-option h-14 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors border border-input hover:bg-input/30 data-[active=true]:bg-input/30"
            >
              <span
                class="theme-swatch size-4 rounded-full border border-input"
                style="background: {theme.color}"
              ></span>
              <span class="theme-label">{theme.name}</span>
              {#if storage.theme === theme.name}
                <Check class="theme-check" size="13" />
              {/if}
            </button>
          {/each}
        </div>
      </div>

      <div class="settings-section flex flex-col shrink-0">
        <div class="flex items-center gap-2.5 mb-2">
          <span class="settings-section-icon"><Eye size="15" /></span>
          <div class="flex flex-col">
            <span class="font-medium">Tab Mask</span>
            <span class="text-xs text-muted">Disguise tab title and favicon</span>
          </div>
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

      <div class="settings-section flex flex-col shrink-0">
        <div class="flex items-center gap-2.5 mb-2">
          <span class="settings-section-icon"><Search size="15" /></span>
          <div class="flex flex-col">
            <span class="font-medium">Search Engine</span>
            <span class="text-xs text-muted">Default search provider</span>
          </div>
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

      <div class="settings-section flex flex-col gap-2 shrink-0">
        <div class="flex items-center gap-2.5">
          <span class="settings-section-icon"><Keyboard size="15" /></span>
          <div class="flex flex-col">
            <span class="font-medium">Panic Key</span>
            <span class="text-xs text-muted">Emergency keybind & redirect URL</span>
          </div>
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

      <div class="settings-section flex flex-col gap-2 shrink-0">
        <div class="flex items-center gap-2.5">
          <span class="settings-section-icon"><Radio size="15" /></span>
          <div class="flex flex-col">
            <span class="font-medium">Transport & Wisp</span>
            <span class="text-xs text-muted">Transport backend and Wisp URL</span>
          </div>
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

      <div class="settings-section flex flex-col shrink-0">
        <div class="flex items-center gap-2.5 mb-2">
          <span class="settings-section-icon"><ShieldCheck size="15" /></span>
          <div class="flex flex-col">
            <span class="font-medium">Privacy</span>
            <span class="text-xs text-muted">Advanced privacy options</span>
          </div>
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
  {/if}
</div>

<style>
  .settings-trigger {
    background: linear-gradient(135deg, rgb(255 255 255 / 9%), rgb(255 255 255 / 3%));
    box-shadow: 0 4px 18px rgb(0 0 0 / 12%);
  }

  .settings-trigger.is-open {
    border-color: color-mix(in srgb, var(--theme-primary) 55%, transparent);
    box-shadow: 0 0 20px color-mix(in srgb, var(--theme-primary) 22%, transparent);
  }

  .settings-panel {
    position: relative;
    background:
      radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--theme-primary) 18%, transparent), transparent 42%),
      color-mix(in srgb, var(--theme-background) 88%, transparent);
    box-shadow:
      0 20px 60px rgb(0 0 0 / 38%),
      inset 0 1px 0 rgb(255 255 255 / 8%);
    scrollbar-color: color-mix(in srgb, var(--theme-muted) 35%, transparent) transparent;
    scrollbar-width: thin;
  }

  .settings-overlay {
    overscroll-behavior: contain;
  }

  .settings-panel::before {
    content: "";
    position: sticky;
    top: -1rem;
    z-index: 1;
    display: block;
    height: 2px;
    margin: -1rem -1rem 0.9rem;
    background: linear-gradient(
      90deg,
      transparent,
      color-mix(in srgb, var(--theme-primary) 85%, white),
      transparent
    );
    box-shadow: 0 0 12px color-mix(in srgb, var(--theme-primary) 55%, transparent);
  }

  .settings-header {
    position: sticky;
    top: -1rem;
    z-index: 2;
    margin: -1rem -1rem 0;
    padding: 1rem 1rem 0.75rem;
    border-bottom: 1px solid var(--theme-border);
    background:
      linear-gradient(180deg, color-mix(in srgb, var(--theme-background) 96%, transparent), color-mix(in srgb, var(--theme-background) 86%, transparent));
    backdrop-filter: blur(18px);
  }

  .settings-emblem {
    color: var(--theme-foreground);
    background: linear-gradient(
      145deg,
      color-mix(in srgb, var(--theme-primary) 75%, white),
      var(--theme-primary)
    );
    box-shadow: 0 5px 18px color-mix(in srgb, var(--theme-primary) 32%, transparent);
  }

  .settings-close {
    color: var(--theme-muted);
    background: rgb(255 255 255 / 4%);
  }

  .settings-close:hover {
    color: var(--theme-foreground);
    background: rgb(255 255 255 / 10%);
  }

  .settings-section {
    padding: 0.75rem;
    border: 1px solid color-mix(in srgb, var(--theme-border) 82%, transparent);
    border-radius: 0.9rem;
    background: linear-gradient(145deg, rgb(255 255 255 / 4%), rgb(255 255 255 / 1%));
    transition:
      border-color 160ms ease,
      background-color 160ms ease;
  }

  .settings-section:hover {
    border-color: color-mix(in srgb, var(--theme-primary) 36%, var(--theme-border));
    background-color: rgb(255 255 255 / 2%);
  }

  .settings-section-icon {
    display: flex;
    width: 1.85rem;
    height: 1.85rem;
    flex: none;
    align-items: center;
    justify-content: center;
    border: 1px solid color-mix(in srgb, var(--theme-primary) 25%, transparent);
    border-radius: 0.65rem;
    color: color-mix(in srgb, var(--theme-primary) 82%, white);
    background: color-mix(in srgb, var(--theme-primary) 12%, transparent);
  }

  .theme-name {
    padding: 0.25rem 0.55rem;
    border: 1px solid var(--theme-border);
    border-radius: 999px;
    color: var(--theme-muted);
    background: rgb(255 255 255 / 4%);
  }

  .settings-panel button:not(.settings-close) {
    transition:
      border-color 150ms ease,
      background-color 150ms ease,
      box-shadow 150ms ease,
      transform 150ms ease;
  }

  .settings-panel button:not(.settings-close):hover {
    border-color: color-mix(in srgb, var(--theme-primary) 45%, var(--theme-border));
  }

  .settings-panel input:focus-visible,
  .settings-panel button:focus-visible {
    outline: 2px solid color-mix(in srgb, var(--theme-primary) 75%, white);
    outline-offset: 2px;
  }

  .theme-option {
    position: relative;
    background: rgb(255 255 255 / 2%);
  }

  .theme-option[data-active="true"] {
    border-color: color-mix(in srgb, var(--theme-primary) 72%, white);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--theme-primary) 42%, transparent);
  }

  .theme-swatch {
    box-shadow: 0 0 12px color-mix(in srgb, var(--theme-primary) 16%, transparent);
  }

  .theme-label {
    max-width: 100%;
    overflow: hidden;
    color: var(--theme-muted);
    font-size: 0.65rem;
    line-height: 1;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .theme-check {
    position: absolute;
    right: 3px;
    top: 3px;
    color: var(--theme-foreground);
    filter: drop-shadow(0 1px 2px rgb(0 0 0 / 80%));
  }

  @media (min-width: 640px) {
    .settings-header {
      top: -1.5rem;
      margin: -1.5rem -1.5rem 0;
      padding: 1.25rem 1.5rem 0.75rem;
    }

    .settings-panel::before {
      top: -1.5rem;
      margin: -1.5rem -1.5rem 0.9rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .settings-section,
    .settings-panel button {
      transition: none;
    }
  }
</style>
