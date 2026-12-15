
<script>
  import {
    MessageCircle,
    Clapperboard,
    AudioLines,
    Sparkles,
    Settings,
    ShieldCheck
  } from "@lucide/svelte";

  let active = $state("Chats");

  const items = [
    { name: "Chats", icon: MessageCircle },
    { name: "Movies", icon: Clapperboard },
    { name: "Soundboard", icon: AudioLines },
    { name: "AI", icon: Sparkles },
    { name: "Settings", icon: Settings },
    { name: "Admin", icon: ShieldCheck }
  ];

  function navigate(name) {
    active = active === name ? "" : name;

    window.dispatchEvent(
      new CustomEvent("ghosty-nav", {
        detail: active
      })
    );
  }
</script>

<nav class="ghosty-nav">
  {#each items as item}
    <button
      class:active={active === item.name}
      onclick={() => navigate(item.name)}
      aria-label={item.name}
    >
      <item.icon size={21} />
      <span>{item.name}</span>
    </button>
  {/each}
</nav>

<style>
  .ghosty-nav {
    position: fixed;
    bottom: 18px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 5px;
    padding: 9px;
    background: rgba(9, 17, 38, 0.94);
    border: 1px solid rgba(255,255,255,.16);
    border-radius: 20px;
    z-index: 9999;
    backdrop-filter: blur(18px);
    max-width: calc(100% - 16px);
  }

  .ghosty-nav button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-width: 55px;
    padding: 8px 5px;
    color: white;
    background: transparent;
    border: 0;
    border-radius: 12px;
    cursor: pointer;
    opacity: .65;
    transition: .2s ease;
  }

  .ghosty-nav button:hover,
  .ghosty-nav button.active {
    opacity: 1;
    background: rgba(255,255,255,.12);
  }

  .ghosty-nav span {
    font-size: 10px;
  }

  @media (max-width: 420px) {
    .ghosty-nav {
      width: calc(100% - 12px);
      justify-content: space-around;
      gap: 0;
    }

    .ghosty-nav button {
      min-width: 0;
      flex: 1;
      padding: 8px 2px;
    }

    .ghosty-nav span {
      font-size: 9px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ghosty-nav button {
      transition: none;
    }
  }
</style>
