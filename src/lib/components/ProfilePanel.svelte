<script>
  import { onMount } from "svelte";
  import { reportVisitorPresence } from "#lib/activity.js";
  import { UserRound, X } from "@lucide/svelte";

  let { onopen, prompt = false, onaccount } = $props();
  let dialog = $state();
  let user = $state(null);
  let mode = $state("login");
  let username = $state("");
  let displayName = $state("");
  let password = $state("");
  let error = $state("");
  let busy = $state(false);
  let loading = $state(true);
  let onboarding = $state(false);
  const ACCOUNT_ENABLED_HOST = "ghosty.wyattjohnson2025.workers.dev";

  onMount(() => {
    if (redirectToAccountHost()) return;
    void refreshProfile();
  });

  function redirectToAccountHost() {
    if (window.location.hostname === ACCOUNT_ENABLED_HOST) return false;
    const destination = new URL(window.location.href);
    destination.protocol = "https:";
    destination.hostname = ACCOUNT_ENABLED_HOST;
    destination.port = "";
    window.location.replace(destination.toString());
    return true;
  }

  $effect(() => {
    if (!prompt) return;
    if (user) {
      onaccount?.();
      if (dialog?.open) dialog.close();
      return;
    }
    showOnboarding();
  });

  function showOnboarding() {
    if (user) {
      onaccount?.();
      if (dialog?.open) dialog.close();
      return;
    }
    onboarding = true;
    mode = "login";
    error = "";
    onopen?.();
    if (dialog && !dialog.open) dialog.showModal();
  }

  function reportProfilePresence() {
    void reportVisitorPresence().catch((requestError) => {
      console.error("Could not associate profile with visitor history", requestError);
    });
  }

  async function profileRequest(endpoint, method = "GET", body) {
    let response;
    try {
      response = await fetch(`/__profile/api/${endpoint}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new Error(
        "Could not reach the profile service. Use the latest pnpm dev, pnpm preview, or pnpm start server.",
      );
    }

    if (!(response.headers.get("content-type") || "").includes("json")) {
      if (redirectToAccountHost()) {
        throw new Error("Opening Ghosty on its account-enabled address…");
      }
      throw new Error(
        "This host does not have the account API enabled. Static-only hosting cannot save accounts.",
      );
    }
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || `Account request failed (${response.status}).`);
    }
    return result;
  }

  async function refreshProfile() {
    loading = true;
    try {
      const result = await profileRequest("me");
      user = result.user;
      if (user) reportProfilePresence();
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not load the profile.";
    } finally {
      loading = false;
    }
  }

  function openPanel() {
    error = "";
    mode = user ? "profile" : "login";
    onopen?.();
    dialog?.showModal();
    void refreshProfile();
  }

  async function submit(event) {
    event.preventDefault();
    error = "";
    busy = true;
    try {
      const endpoint = mode === "register" ? "register" : "login";
      const result = await profileRequest(endpoint, "POST", {
        username,
        password,
        ...(mode === "register" ? { displayName } : {}),
      });
      user = result.user;
      reportProfilePresence();
      password = "";
      username = "";
      displayName = "";
      mode = "profile";
      onboarding = false;
      onaccount?.();
      dialog?.close();
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not complete the account request.";
    } finally {
      busy = false;
    }
  }

  async function logout() {
    error = "";
    busy = true;
    try {
      await profileRequest("logout", "POST", {});
      user = null;
      mode = "login";
      onboarding = true;
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not log out.";
    } finally {
      busy = false;
    }
  }
</script>

<div
  class="fixed top-16 left-3 z-20 sm:top-4 sm:left-[calc(50%-16.5rem)]"
>
  <button
    type="button"
    onclick={openPanel}
    class="flex h-10 items-center gap-2 rounded-full border border-primary/35 bg-background/85 px-4 text-sm shadow-lg shadow-primary/15 backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-primary/70 hover:shadow-primary/35"
  >
    <UserRound size="16" />
    <span class="max-w-32 truncate">{user?.displayName || "Profile"}</span>
  </button>
</div>

<dialog
  bind:this={dialog}
  aria-labelledby="profile-title"
  aria-describedby="profile-description"
  oncancel={(event) => {
    if (onboarding) event.preventDefault();
  }}
  class="m-auto max-h-[90dvh] w-[min(28rem,calc(100%-1rem))] overflow-y-auto rounded-3xl border border-primary/30 bg-background p-0 text-foreground shadow-[0_30px_120px_-30px_rgba(0,0,0,0.8)] backdrop:bg-black/65 backdrop:backdrop-blur-sm"
>
  <section class="flex flex-col gap-5 p-5 sm:p-7">
    <header class="flex items-start justify-between gap-4">
      <div>
        <p class="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-primary">
          Ghosty / Profile
        </p>
        <h2 id="profile-title" class="mt-1 text-xl font-semibold">
          {user
            ? "Your profile"
            : onboarding
              ? "Sign up or log in"
              : "Welcome to Ghosty"}
        </h2>
        <p id="profile-description" class="mt-1 text-sm text-muted">
          {user
            ? "Manage your signed-in profile."
            : onboarding
              ? "Before you use this website, please create an account so Ghosty can remember your sign-in, or log in to an existing account."
              : "Create an account or sign in."}
        </p>
      </div>
      {#if !onboarding}
      <button
        type="button"
        aria-label="Close profile"
        onclick={() => dialog?.close()}
        class="flex size-9 shrink-0 items-center justify-center rounded-full border border-input bg-background/60 transition hover:border-primary/40 hover:bg-primary/10"
      >
        <X size="16" />
      </button>
      {/if}
    </header>

    {#if loading}
      <p class="rounded-xl border border-input bg-input/20 p-4 text-sm text-muted">
        Loading profile...
      </p>
    {:else if user}
      <div class="rounded-2xl border border-primary/20 bg-primary/[0.06] p-5">
        <div
          class="flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary"
        >
          <UserRound size="22" />
        </div>
        <p class="mt-4 text-xs text-muted">Signed in as</p>
        <p class="mt-1 text-2xl font-semibold">{user.displayName}</p>
        <p class="mt-1 font-mono text-sm text-muted">@{user.username}</p>
      </div>
      <p class="text-xs leading-relaxed text-muted">
        Other visitors cannot see your profile. Site admins may see your
        username and display name alongside activity from this IP address.
      </p>
      <button
        type="button"
        disabled={busy}
        onclick={logout}
        class="h-10 rounded-xl border border-input bg-input/20 px-4 text-sm font-medium transition hover:bg-secondary disabled:opacity-50"
      >
        {busy ? "Signing out..." : "Log out"}
      </button>
    {:else}
      <div class="grid grid-cols-2 gap-1 rounded-xl border border-input bg-input/20 p-1">
        <button
          type="button"
          aria-pressed={mode === "login"}
          onclick={() => {
            mode = "login";
            error = "";
          }}
          class={"rounded-lg px-3 py-2 text-sm font-medium transition " +
            (mode === "login"
              ? "bg-primary/15 text-primary"
              : "text-muted hover:text-foreground")}
        >
          Log in
        </button>
        <button
          type="button"
          aria-pressed={mode === "register"}
          onclick={() => {
            mode = "register";
            error = "";
          }}
          class={"rounded-lg px-3 py-2 text-sm font-medium transition " +
            (mode === "register"
              ? "bg-primary/15 text-primary"
              : "text-muted hover:text-foreground")}
        >
          Sign up
        </button>
      </div>

      <form onsubmit={submit} class="flex flex-col gap-3">
        {#if mode === "register"}
          <label for="profile-display-name" class="text-sm font-medium">
            Display name
          </label>
          <input
            id="profile-display-name"
            bind:value={displayName}
            maxlength="48"
            autocomplete="nickname"
            required
            class="h-10 rounded-xl border border-input bg-input/30 px-3 text-sm outline-none focus:border-primary"
            placeholder="What should we call you?"
          />
        {/if}
        <label for="profile-username" class="text-sm font-medium">
          Username
        </label>
        <input
          id="profile-username"
          bind:value={username}
          minlength="1"
          maxlength="24"
          autocomplete="username"
          required
          class="h-10 rounded-xl border border-input bg-input/30 px-3 text-sm outline-none focus:border-primary"
          placeholder="Choose a username"
        />
        <label for="profile-password" class="text-sm font-medium">
          Password
        </label>
        <input
          id="profile-password"
          bind:value={password}
          type="password"
          minlength="1"
          maxlength="128"
          autocomplete={mode === "register" ? "new-password" : "current-password"}
          required
          class="h-10 rounded-xl border border-input bg-input/30 px-3 text-sm outline-none focus:border-primary"
          placeholder={mode === "register" ? "At least 1 character" : "Enter your password"}
        />
        {#if mode === "register"}
          <p class="text-xs leading-relaxed text-muted">
            Your account is saved on the server. Passwords are stored as secure
            hashes. You’ll stay signed in until you log out. Site admins can see
            your profile name alongside visitor activity.
          </p>
        {/if}
        <button
          type="submit"
          disabled={busy}
          class="h-10 rounded-xl border border-primary/35 bg-primary/15 px-4 text-sm font-semibold transition hover:bg-primary/25 disabled:opacity-50"
        >
          {busy
            ? "Please wait..."
            : mode === "register"
              ? "Sign up"
              : "Log in"}
        </button>
      </form>
    {/if}

    {#if error}
      <p
        role="alert"
        class="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm"
      >
        {error}
      </p>
    {/if}
  </section>
</dialog>
