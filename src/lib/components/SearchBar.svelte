<script>
  import { storage } from "#lib/storage.svelte.js";
  import { isUrl } from "#lib/utils.js";
  import {
    Calculator,
    Check,
    Copy,
    Globe,
    History,
    RotateCcwClock,
    Search,
    X,
  } from "@lucide/svelte";
  import { fly } from "svelte/transition";

  let {
    chemical,
    ready,
    dropdownOpen = $bindable(false),
    onsearch,
    onfocusinput,
  } = $props();

  let query = $state("");
  let suggestions = $state([]);
  let suggestionsLoaded = $state(false);
  let focused = $state(false);
  let container = $state();
  let copied = $state(false);
  let timeoutId = null;

  const recentHistory = $derived(storage.history.slice(0, 6));

  const mode = $derived(
    !focused
      ? null
      : query.trim()
        ? !ready || !suggestionsLoaded
          ? "loading"
          : suggestions.length > 0
            ? "suggestions"
            : null
        : recentHistory.length > 0
          ? "history"
          : null,
  );

  $effect(() => {
    dropdownOpen = mode !== null;
  });

  $effect(() => {
    const val = query.trim();
    const currentChemical = chemical;

    if (!val) {
      suggestions = [];
      suggestionsLoaded = true;
      return;
    }

    if (!currentChemical || !ready) {
      suggestions = [];
      suggestionsLoaded = false;
      return;
    }

    let active = true;
    suggestionsLoaded = false;
    currentChemical
      .autocomplete(val)
      .then((results) => {
        if (!active || query.trim() !== val) return;
        suggestions = results.slice(0, 6);
        suggestionsLoaded = true;
      })
      .catch((error) => {
        console.error("Search suggestions failed", error);
        if (!active) return;
        suggestions = [];
        suggestionsLoaded = true;
      });

    return () => {
      active = false;
    };
  });

  function handleInput(e) {
    if (e.target.value.trim()) onfocusinput?.();
  }

  function submit(target) {
    if (!target) return;
    focused = false;
    query = "";
    suggestions = [];
    suggestionsLoaded = false;
    onsearch?.(target);
  }

  function handleKeydown(e) {
    if (e.key === "Enter" && query.trim()) {
      submit(query);
      e.target.blur();
    } else if (e.key === "Escape") {
      focused = false;
      e.target.blur();
    }
  }

  function handleCopy(result) {
    navigator.clipboard.writeText(result);
    copied = true;

    if (timeoutId) clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      copied = false;
    }, 2000);
  }
</script>

<svelte:window
  onpointerdown={(e) => {
    if (focused && container && !container.contains(e.target)) focused = false;
  }}
/>

<div
  bind:this={container}
  class="relative flex w-[calc(100vw-2rem)] max-w-3xl flex-col items-center"
>
  <div
    class="flex h-13 w-full items-center rounded-full border border-input bg-input/30 pr-2"
  >
    <div class="flex justify-center items-center p-2 h-full aspect-square">
      <Search size="18" class="text-muted" />
    </div>
    <input
      bind:value={query}
      onfocus={() => {
        focused = true;
        onfocusinput?.();
      }}
      onkeydown={handleKeydown}
      oninput={handleInput}
      aria-label="Search websites or enter a URL"
      autocomplete="off"
      spellcheck="false"
      placeholder="Search or Type URL"
      class="w-full h-full bg-transparent outline-none placeholder:text-muted"
    />
  </div>

  {#if mode}
    <div
      in:fly={{ y: -8, duration: 160 }}
      out:fly={{ y: -4, duration: 100 }}
      class="absolute top-full z-20 flex w-full flex-col items-center"
    >
      {#if mode === "history"}
        {#each recentHistory as item}
          <div
            onclick={() => submit(item)}
            role="button"
            tabindex="0"
            onkeydown={(e) => e.key === "Enter" && submit(item)}
            class="text-left w-full h-12 cursor-pointer flex items-center gap-2 px-2.75"
          >
            <div class="size-8 flex items-center justify-center shrink-0">
              <History class="text-muted" size="18" />
            </div>
            <div
              class="h-full w-full min-w-0 flex items-center justify-between gap-2 border-b border-border pr-1"
            >
              <span class="truncate">{item}</span>
              <button
                type="button"
                aria-label="Remove from history"
                onclick={(e) => {
                  e.stopPropagation();
                  storage.removeHistory(item);
                }}
                class="size-7 rounded-full flex items-center justify-center text-muted hover:bg-input/30 transition-colors cursor-pointer shrink-0"
              >
                <X size="15" />
              </button>
            </div>
          </div>
        {/each}
      {:else}
        {#if mode === "loading"}
          <div
            role="status"
            class="flex h-12 w-full items-center gap-3 px-3 text-sm text-muted"
          >
            <span class="size-4 animate-spin rounded-full border-2 border-primary/20 border-t-primary"></span>
            Preparing search suggestions…
          </div>
        {:else}
        {#each suggestions as suggestion}
          {#if suggestion.type === "math"}
            <button
              onclick={() => handleCopy(suggestion.data.result)}
              class="text-left w-full h-12 cursor-pointer flex items-center gap-2 px-2.75"
            >
              <div class="size-8 flex items-center justify-center shrink-0">
                <Calculator class="text-muted" size="18" />
              </div>
              <div
                class="h-full w-full min-w-0 flex items-center justify-between gap-2 border-b border-border pr-1"
              >
                <div class="flex flex-col justify-center">
                  <p class="leading-4.5 truncate w-full">
                    {suggestion.data.result}
                  </p>
                  <p class="text-xs text-muted truncate w-full">
                    {suggestion.data.equation}
                  </p>
                </div>
                <div
                  class="size-7 rounded-full flex items-center justify-center text-muted hover:bg-input/30 transition-colors cursor-pointer shrink-0"
                >
                  {#if copied}
                    <Check size="15" />
                  {:else}
                    <Copy size="15" />
                  {/if}
                </div>
              </div>
            </button>
          {:else if suggestion.type === "plain"}
            <button
              onclick={() => submit(suggestion.fullURL)}
              class="text-left w-full h-12 cursor-pointer flex items-center gap-2 px-2.75"
            >
              <div class="size-8 flex items-center justify-center shrink-0">
                {#if storage.isInHistory(suggestion.fullURL)}
                  <RotateCcwClock class="text-muted" size="18" />
                {:else if isUrl(suggestion.fullURL)}
                  <Globe class="text-muted" size="18" />
                {:else}
                  <Search class="text-muted" size="18" />
                {/if}
              </div>
              <div
                class="h-full w-full min-w-0 flex items-center border-b border-border"
              >
                <span class="truncate block w-full">
                  {#each suggestion.data as part}
                    {#if part.highlight}
                      <b>{part.text}</b>
                    {:else}
                      <span>{part.text}</span>
                    {/if}
                  {/each}
                </span>
              </div>
            </button>
          {:else if suggestion.type === "rich"}
            <button
              onclick={() => submit(suggestion.data.title)}
              class="text-left w-full h-12 cursor-pointer flex items-center gap-2 px-2.75"
            >
              <div class="size-8 flex items-center justify-center shrink-0">
                {#if storage.isInHistory(suggestion.data.title)}
                  <History class="text-muted" size="18" />
                {:else if suggestion.data.image}
                  <img
                    class="w-6 rounded-sm"
                    alt={suggestion.data.title}
                    src={suggestion.data.image}
                  />
                {:else}
                  <Search class="text-muted" size="18" />
                {/if}
              </div>
              <div
                class="h-full w-full min-w-0 flex flex-col justify-center border-b border-border"
              >
                <p class="leading-4.5 truncate w-full">
                  {suggestion.data.title}
                </p>
                {#if suggestion.data.description}
                  <p class="text-xs text-muted truncate w-full">
                    {suggestion.data.description}
                  </p>
                {/if}
              </div>
            </button>
          {/if}
        {/each}
        {/if}
      {/if}
    </div>
  {/if}
</div>
