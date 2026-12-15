<script>
  import { ShieldCheck, X } from "@lucide/svelte";
  import { onMount } from "svelte";

  const ADMIN_SESSION_KEY = "ghosty-admin-session";

  let { onopen, open = $bindable(false) } = $props();
  let dialog = $state();

  $effect(() => {
    if (!dialog) return;

    if (open && !dialog.open) {
      openPanel();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  });

  let activeSection = $state("Overview");

  const adminTabs = [
    "Overview",
    "Visitors",
    "Security",
    "Users",
    "Activity",
  ];
  let password = $state("");
  let authenticated = $state(false);
  let profileAdminSession = $state(false);
  let checkingProfileAdmin = $state(false);
  let profileAdminUsername = $state("");
  let bans = $state([]);
  let visitors = $state([]);
  let users = $state([]);
  let selectedVisitor = $state(null);
  let historyLoading = $state(false);
  let currentIp = $state("");
  let ip = $state("");
  let editingIp = $state("");
  let nameDraft = $state("");
  let visitorSearch = $state("");
  let visitorFilter = $state("all");
  let lastUpdated = $state(0);
  let error = $state("");
  let busy = $state(false);
  let resetToken = $state("");
  let resetPassword = $state("");
  let resetPasswordConfirmation = $state("");
  let resetNotice = $state("");
  let refreshTimer;
  let activeVisitorCount = $derived(
    visitors.filter((visitor) => visitor.active).length,
  );
  const visitorFilters = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "blocked", label: "Blocked" },
  ];
  let filteredVisitors = $derived(
    visitors.filter((visitor) => {
      const query = visitorSearch.trim().toLowerCase();
      const matchesSearch =
        !query ||
        `${visitor.ip} ${visitor.name || ""} ${(visitor.profiles || [])
          .map((profile) => `${profile.username} ${profile.displayName}`)
          .join(" ")}`.toLowerCase().includes(query);
      const matchesFilter =
        visitorFilter === "all" ||
        (visitorFilter === "active" && visitor.active) ||
        (visitorFilter === "blocked" && visitor.banned);
      return matchesSearch && matchesFilter;
    }),
  );

  function visitorTitle(visitor) {
    const profiles = visitor.profiles || [];
    return profiles.length
      ? profiles.map((profile) => `@${profile.username}`).join(", ")
      : visitor.name || "Guest visitor";
  }

  function visitorSubtitle(visitor) {
    const profiles = visitor.profiles || [];
    if (profiles.length) {
      const displayNames = profiles
        .map((profile) => profile.displayName)
        .filter(Boolean);
      return displayNames.length
        ? displayNames.join(", ")
        : visitor.name || "Ghosty account";
    }
    return visitor.name || "No account linked";
  }

  onMount(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const token = fragment.get("admin-reset");
    if (token) {
      password = "";
      authenticated = false;
      try {
        window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
      } catch (sessionError) {
        console.error("Could not clear the admin session for password reset", sessionError);
        error = "Could not clear the previous admin session.";
      }

      resetToken = token;
      onopen?.();
      dialog?.showModal();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
      return;
    }

    try {
      password = window.sessionStorage.getItem(ADMIN_SESSION_KEY) || "";
      authenticated = Boolean(password);
    } catch (sessionError) {
      console.error("Could not restore the admin browser session", sessionError);
      error = "Could not restore the admin session from this browser tab.";
    }
  });

 function openPanel() {
  open = true;
  error = "";
  onopen?.();
  dialog?.showModal();

  if (authenticated) {
    void refreshBans();
    startLiveRefresh();
  } else {
    void tryProfileAdminLogin();
  }
}
  async function tryProfileAdminLogin() {
    checkingProfileAdmin = true;
    try {
      const response = await fetch("/__profile/api/me");
      if (!response.ok || !(response.headers.get("content-type") || "").includes("json")) return;
      const result = await response.json();
      if (!result.user?.isAdmin) return;
      profileAdminUsername = result.user.username;
      busy = true;
      await loadBans();
      profileAdminSession = true;
      authenticated = true;
      startLiveRefresh();
    } catch (requestError) {
      error = requestError instanceof Error
        ? requestError.message
        : "Could not verify profile admin access.";
    } finally {
      busy = false;
      checkingProfileAdmin = false;
    }
  }

  function stopLiveRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = undefined;
  }

  function resetPanel() {
    stopLiveRefresh();
    password = "";
    authenticated = false;
    profileAdminSession = false;
    checkingProfileAdmin = false;
    profileAdminUsername = "";
    bans = [];
    visitors = [];
    selectedVisitor = null;
    historyLoading = false;
    currentIp = "";
    ip = "";
    editingIp = "";
    nameDraft = "";
    visitorSearch = "";
    visitorFilter = "all";
    lastUpdated = 0;
    error = "";
    busy = false;
    resetToken = "";
    resetPassword = "";
    resetPasswordConfirmation = "";
    resetNotice = "";
  }

  function signOut() {
    try {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch (sessionError) {
      console.error("Could not clear the admin browser session", sessionError);
      error = "Could not clear the saved session. Close this browser tab to sign out.";
      return;
    }

    resetPanel();
    resetNotice = "You have signed out.";
  }
function handleClose() {
  open = false;
  stopLiveRefresh();

  if (!authenticated) password = "";
}

  async function requestApi(method, body, endpoint = "/__admin/api/bans") {
    let response;
    const isPasswordResetRequest = endpoint.startsWith(
      "/__admin/api/password-reset/",
    );
    try {
      response = await fetch(endpoint, {
        method,
        headers: {
          ...(!isPasswordResetRequest
            ? { Authorization: `Bearer ${password}` }
            : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new Error(
        "Could not reach the admin API. Check that the Node or Vite server is running.",
      );
    }

    let result;
    if (!(response.headers.get("content-type") || "").includes("json")) {
      throw new Error(
        "This server did not return the admin API. Run the site with pnpm dev or pnpm start; static-only hosting cannot store a global visitor list.",
      );
    }
    try {
      result = await response.json();
    } catch {
      throw new Error(
        "The admin API returned an invalid response. Check that the current server version includes the admin service.",
      );
    }

    if (!response.ok) {
      if (response.status === 401 && !isPasswordResetRequest) {
        password = "";
        authenticated = false;
        stopLiveRefresh();
        bans = [];
        visitors = [];
        selectedVisitor = null;
        try {
          window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
        } catch (sessionError) {
          console.error("Could not clear the expired admin session", sessionError);
        }
      }
      throw new Error(result.error || `Admin request failed (${response.status}).`);
    }
    return result;
  }

  async function loadBans() {
    const result = await requestApi("GET");
    if (!Array.isArray(result.bans) || !Array.isArray(result.visitors)) {
      throw new Error("The admin API returned an invalid visitor list.");
    }
    bans = result.bans;
    visitors = result.visitors;
    users = Array.isArray(result.users) ? result.users : [];
    currentIp = result.currentIp || "";
    lastUpdated = Date.now();
  }

  function startLiveRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => {
      if (!authenticated || busy) return;
      void loadBans().catch((requestError) => {
        console.error("Could not refresh admin visitor history", requestError);
        error = "Live visitor refresh failed. Use Refresh to try again.";
      });
    }, 10_000);
  }

  async function openVisitor(visitor) {
    selectedVisitor = { ...visitor, events: [] };
    historyLoading = true;
    error = "";
    try {
      const result = await requestApi(
        "GET",
        undefined,
        `/__admin/api/visitor?ip=${encodeURIComponent(visitor.ip)}`,
      );
      if (selectedVisitor?.ip === visitor.ip) {
        selectedVisitor = result.visitor;
      }
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not load visitor activity.";
    } finally {
      if (selectedVisitor?.ip === visitor.ip) historyLoading = false;
    }
  }

  function editName(visitor) {
    editingIp = visitor.ip;
    nameDraft = visitor.name || "";
    error = "";
  }

  async function saveName(event, visitor) {
    event.preventDefault();
    error = "";
    busy = true;
    try {
      const result = await requestApi("POST", {
        action: "name",
        ip: visitor.ip,
        name: nameDraft,
      });
      visitors = visitors.map((entry) =>
        entry.ip === visitor.ip ? { ...entry, name: result.name } : entry,
      );
      bans = bans.map((entry) =>
        entry.ip === visitor.ip ? { ...entry, name: result.name } : entry,
      );
      if (selectedVisitor?.ip === visitor.ip) {
        selectedVisitor = { ...selectedVisitor, name: result.name };
      }
      editingIp = "";
      nameDraft = "";
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not save the visitor name.";
    } finally {
      busy = false;
    }
  }

  async function refreshBans() {
    error = "";
    busy = true;
    try {
      await loadBans();
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not load the IP blacklist.";
    } finally {
      busy = false;
    }
  }

  async function unlock(event) {
    event.preventDefault();
    error = "";
    busy = true;
    try {
      await loadBans();
      try {
        window.sessionStorage.setItem(ADMIN_SESSION_KEY, password);
      } catch (sessionError) {
        console.error("Could not save the admin browser session", sessionError);
        throw new Error(
          "Could not keep the admin session in this browser tab. Check browser storage settings.",
        );
      }
      authenticated = true;
      profileAdminSession = false;
      profileAdminUsername = "";
      startLiveRefresh();
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not verify the admin password.";
    } finally {
      busy = false;
    }
  }

  async function requestPasswordReset() {
    error = "";
    resetNotice = "";
    busy = true;
    try {
      const result = await requestApi(
        "POST",
        {},
        "/__admin/api/password-reset/request",
      );
      resetNotice = result.message;
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not request a password reset email.";
    } finally {
      busy = false;
    }
  }

  async function completePasswordReset(event) {
    event.preventDefault();
    error = "";
    resetNotice = "";
    if (resetPassword !== resetPasswordConfirmation) {
      error = "The new passwords do not match.";
      return;
    }

    busy = true;
    try {
      await requestApi(
        "POST",
        { token: resetToken, password: resetPassword },
        "/__admin/api/password-reset/complete",
      );
      password = "";
      resetToken = "";
      resetPassword = "";
      resetPasswordConfirmation = "";
      resetNotice = "Password updated. Sign in with your new password.";
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not reset the admin password.";
    } finally {
      busy = false;
    }
  }

  async function updateBan(action, address) {
    error = "";
    busy = true;
    try {
      const result = await requestApi("POST", { action, ip: address });
      const updatedIp = result.ip || address;
      if (action === "ban") {
        bans = [
          { ip: updatedIp, createdAt: Date.now() },
          ...bans.filter((ban) => ban.ip !== updatedIp),
        ];
        ip = "";
      } else {
        bans = bans.filter((ban) => ban.ip !== updatedIp);
      }
      visitors = visitors.map((visitor) =>
        visitor.ip === updatedIp
          ? { ...visitor, banned: action === "ban" }
          : visitor,
      );
      if (selectedVisitor?.ip === updatedIp) {
        selectedVisitor = {
          ...selectedVisitor,
          banned: action === "ban",
        };
      }
    } catch (requestError) {
      error =
        requestError instanceof Error
          ? requestError.message
          : "Could not update the IP blacklist.";
    } finally {
      busy = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  onclose={handleClose}
  aria-labelledby="admin-title"
  aria-describedby="admin-description"
  class="m-auto max-h-[90dvh] w-[min(52rem,calc(100%-1rem))] overflow-y-auto rounded-[2rem] border border-primary/30 bg-gradient-to-br from-background via-background to-primary/10 p-0 text-foreground shadow-[0_35px_120px_-35px_rgba(0,0,0,0.9)] backdrop:bg-black/70 backdrop:backdrop-blur-md"
>
  <section class="relative flex flex-col gap-5 overflow-hidden p-5 sm:p-7">
    <div
      aria-hidden="true"
      class="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-primary/10 blur-3xl"
    ></div>
    <header class="relative flex items-start justify-between gap-4">
      <div class="flex items-center gap-3">
        <div
          class="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-lg shadow-primary/10"
        >
          <ShieldCheck size="22" />
        </div>
        <div>
          <p class="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-primary">
            Ghosty / Security
          </p>
          <h2 id="admin-title" class="mt-0.5 text-xl font-semibold">
            Admin panel
          </h2>
          <p id="admin-description" class="mt-1 text-sm text-muted">
            Visitor activity and IP access controls
          </p>
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        {#if authenticated && profileAdminSession}
          <span class="max-w-40 truncate text-xs text-muted">
            Profile admin: @{profileAdminUsername}
          </span>
        {:else if authenticated}
          <button
            type="button"
            disabled={busy}
            onclick={signOut}
            class="h-9 rounded-full border border-input/80 bg-background/60 px-3 text-xs font-medium transition hover:border-primary/40 hover:bg-primary/10 disabled:opacity-50"
          >
            Sign out
          </button>
        {/if}
        <button
          type="button"
          aria-label="Close admin panel"
          onclick={() => dialog?.close()}
          class="flex size-9 items-center justify-center rounded-full border border-input/80 bg-background/60 transition hover:rotate-90 hover:border-primary/40 hover:bg-primary/10"
        >
          <X size="16" />
        </button>
      </div>
    </header>

    {#if resetNotice}
      <p role="status" class="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted">
        {resetNotice}
      </p>
    {/if}

    {#if !authenticated}
      {#if checkingProfileAdmin && !resetToken}
        <p class="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted">
          Checking your signed-in profile for admin access...
        </p>
      {:else if resetToken}
        <form onsubmit={completePasswordReset} class="flex flex-col gap-3">
          <label for="admin-reset-password" class="text-sm font-medium">
            New admin password
          </label>
          <input
            id="admin-reset-password"
            bind:value={resetPassword}
            type="password"
            autocomplete="new-password"
            minlength="16"
            maxlength="128"
            required
            class="h-10 rounded-xl border border-input bg-input/30 px-3 outline-none focus:border-primary"
          />
          <label for="admin-reset-password-confirmation" class="text-sm font-medium">
            Confirm new password
          </label>
          <input
            id="admin-reset-password-confirmation"
            bind:value={resetPasswordConfirmation}
            type="password"
            autocomplete="new-password"
            minlength="16"
            maxlength="128"
            required
            class="h-10 rounded-xl border border-input bg-input/30 px-3 outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={busy}
            class="h-10 rounded-xl border border-primary/35 bg-primary/15 px-4 font-medium hover:bg-primary/25 disabled:opacity-50"
          >
            {busy ? "Updating..." : "Reset password"}
          </button>
          <button
            type="button"
            onclick={() => (resetToken = "")}
            class="text-sm text-muted underline underline-offset-2"
          >
            Back to sign in
          </button>
        </form>
      {:else}
        <form onsubmit={unlock} class="flex flex-col gap-3">
          <label for="admin-password" class="text-sm font-medium">
            Admin password
          </label>
          <input
            id="admin-password"
            bind:value={password}
            type="password"
            autocomplete="current-password"
            required
            class="h-10 rounded-xl border border-input bg-input/30 px-3 outline-none focus:border-primary"
            placeholder="Enter the server admin password"
          />
          <button
            type="submit"
            disabled={busy}
            class="h-10 rounded-xl border border-primary/35 bg-primary/15 px-4 font-medium hover:bg-primary/25 disabled:opacity-50"
          >
            {busy ? "Checking..." : "Unlock"}
          </button>
        </form>
        <button
          type="button"
          onclick={requestPasswordReset}
          disabled={busy}
          class="self-start text-sm text-primary underline underline-offset-2 disabled:opacity-50"
        >
          {busy ? "Sending..." : "Forgot password?"}
           </button>
      {/if}
      {:else}
      <div class="flex flex-col gap-5">

        <!-- Admin navigation -->
        <nav class="flex flex-wrap gap-2 border-b border-white/10 pb-4" aria-label="Admin sections">
          {#each adminTabs as tab}
            <button
              type="button"
              aria-pressed={activeSection === tab}
              onclick={() => (activeSection = tab)}
              class={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
                activeSection === tab
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-transparent text-muted hover:border-input hover:bg-secondary/50 hover:text-foreground"
              }`}
            >
              {tab}
            </button>
          {/each}
        </nav>

        {#if activeSection === "Users"}
  <section class="flex flex-col gap-3">
    <div>
      <h3 class="text-lg font-semibold">Users</h3>
      <p class="text-sm text-muted">Manage visitor access.</p>
    </div>

    {#each visitors as visitor (visitor.ip)}
      <div class="flex items-center justify-between gap-3 rounded-xl border border-input/70 bg-background/50 p-4">
        <div class="min-w-0">
          <p class="truncate font-medium">{visitorTitle(visitor)}</p>
          <p class="truncate text-xs text-muted">{visitorSubtitle(visitor)}</p>
        </div>

        <button
          type="button"
          disabled={busy}
          onclick={() => updateBan(visitor.banned ? "unban" : "ban", visitor.ip)}
          class={`shrink-0 rounded-lg border px-4 py-2 text-sm font-medium ${
            visitor.banned
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {visitor.banned ? "Unban" : "Ban"}
        </button>
      </div>
    {/each}

    {#if visitors.length === 0}
      <p class="rounded-xl border border-dashed border-input p-5 text-center text-sm text-muted">
        No users found yet.
      </p>
    {/if}
  </section>
{:else if activeSection === "Overview" || activeSection === "Visitors" || activeSection === "Security"}
          <div class="flex flex-col gap-4">
        <div class="grid grid-cols-3 gap-2 sm:gap-3">
          <div
            class="rounded-2xl border border-input/80 bg-background/55 p-3 sm:p-4"
          >
            <p class="text-xs text-muted">Total visitors</p>
            <p class="mt-1 text-2xl font-semibold tracking-tight">
              {visitors.length}
            </p>
            <p class="mt-0.5 text-[0.68rem] text-muted">unique IP addresses</p>
          </div>
          <div
            class="rounded-2xl border border-green-500/20 bg-green-500/[0.06] p-3 sm:p-4"
          >
            <p class="flex items-center gap-1.5 text-xs text-muted">
              <span class="size-1.5 animate-pulse rounded-full bg-green-400"></span>
              Active now
            </p>
            <p class="mt-1 text-2xl font-semibold tracking-tight text-green-300">
              {activeVisitorCount}
            </p>
            <p class="mt-0.5 text-[0.68rem] text-muted">seen in 2 minutes</p>
          </div>
          <div
            class="rounded-2xl border border-destructive/20 bg-destructive/[0.05] p-3 sm:p-4"
          >
            <p class="text-xs text-muted">Blocked</p>
            <p class="mt-1 text-2xl font-semibold tracking-tight">
              {bans.length}
            </p>
            <p class="mt-0.5 text-[0.68rem] text-muted">IP addresses</p>
          </div>
        </div>
        <p class="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted">
          IP blocks can affect everyone on the same home, school, or public
          network. People may also get a different IP address.
        </p>
        {#if currentIp}
          <p class="text-xs text-muted">Your current IP: {currentIp}</p>
        {/if}
        <p class="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted">
          Visitor IP history is kept on the server indefinitely. Names are
          admin labels, not verified identities. People sharing one public IP
          appear as one entry.
        </p>

        {#if selectedVisitor}
          <section class="flex flex-col gap-4 rounded-2xl border border-primary/20 bg-background/45 p-4 sm:p-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <button
                  type="button"
                  onclick={() => (selectedVisitor = null)}
                  class="text-xs font-medium text-primary underline underline-offset-2"
                >
                  Back to visitor directory
                </button>
                <h3 class="mt-2 break-words text-lg font-semibold">
                  {visitorTitle(selectedVisitor)}
                </h3>
                <p class="mt-1 text-sm text-muted">
                  {visitorSubtitle(selectedVisitor)}
                </p>
              </div>
              <div class="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onclick={() => {
                    const visitor = selectedVisitor;
                    selectedVisitor = null;
                    editName(visitor);
                  }}
                  class="h-9 rounded-xl border border-input px-3 text-xs font-medium transition hover:bg-secondary disabled:opacity-50"
                >
                  Edit label
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onclick={() =>
                    updateBan(
                      selectedVisitor.banned ? "unban" : "ban",
                      selectedVisitor.ip,
                    )}
                  class={"h-9 rounded-xl border px-3 text-xs font-semibold transition disabled:opacity-50 " +
                    (selectedVisitor.banned
                      ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
                      : "border-destructive/25 bg-destructive/10 text-destructive hover:bg-destructive/20")}
                >
                  {selectedVisitor.banned ? "Unblock" : "Block"}
                </button>
              </div>
            </div>
            <div class="grid gap-2 rounded-xl border border-input/70 bg-background/50 p-3 text-xs sm:grid-cols-2">
              <p>First seen: {new Date(selectedVisitor.firstSeen).toLocaleString()}</p>
              <p>Last seen: {new Date(selectedVisitor.lastSeen).toLocaleString()}</p>
            </div>
            {#if selectedVisitor.profiles?.length}
              <div class="rounded-xl border border-primary/20 bg-primary/5 p-3">
                <h4 class="text-sm font-medium">Linked profile accounts</h4>
                <ul class="mt-2 flex flex-col gap-1 text-sm">
                  {#each selectedVisitor.profiles as profile (profile.username)}
                    <li><span class="font-medium">@{profile.username}</span> · {profile.displayName}</li>
                  {/each}
                </ul>
              </div>
            {/if}
            <div>
              <div class="flex items-center justify-between gap-3">
                <h4 class="font-medium">Activity history</h4>
                <span class="text-xs text-muted">
                  {selectedVisitor.events?.length || 0} events
                </span>
              </div>
              <p class="mt-1 text-xs leading-relaxed text-muted">
                Submitted searches and visited addresses are recorded. Page
                contents and passwords are not collected.
              </p>
            </div>
            {#if historyLoading}
              <p class="rounded-xl border border-input/70 p-4 text-center text-sm text-muted">
                Loading activity...
              </p>
            {:else if selectedVisitor.events?.length}
              <ol class="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
                {#each selectedVisitor.events as event, index (`${event.createdAt}-${index}`)}
                  <li class="rounded-xl border border-input/70 bg-background/55 p-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-primary">
                        {event.type === "search" ? "Search submitted" : "Visited address"}
                      </span>
                      <time class="text-[0.68rem] text-muted">
                        {new Date(event.createdAt).toLocaleString()}
                      </time>
                    </div>
                    <p class="mt-2 break-all text-sm leading-relaxed">
                      {event.target}
                    </p>
                  </li>
                {/each}
              </ol>
            {:else}
              <p class="rounded-xl border border-dashed border-input/80 p-4 text-center text-sm text-muted">
                No searches or navigation events have been recorded for this IP yet.
              </p>
            {/if}
          </section>
        {:else}
        <div class="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 class="font-medium">Visitor directory</h3>
            <p class="mt-0.5 text-xs text-muted">
              {visitors.length} unique IP{visitors.length === 1 ? "" : "s"} recorded
            </p>
          </div>
          <div class="flex items-center gap-3 text-xs text-muted">
            <span>Synced {lastUpdated ? new Date(lastUpdated).toLocaleTimeString() : "now"}</span>
            <button
              type="button"
              disabled={busy}
              onclick={refreshBans}
              class="font-medium text-primary underline underline-offset-2 disabled:opacity-50"
            >
              {busy ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>
        <div class="flex flex-col gap-2 sm:flex-row">
          <input
            bind:value={visitorSearch}
            type="search"
            aria-label="Search visitors"
            placeholder="Search by IP or name"
            class="h-10 min-w-0 flex-1 rounded-xl border border-input/80 bg-background/55 px-3 text-sm outline-none transition focus:border-primary/60 focus:ring-2 focus:ring-primary/15"
          />
          <div
            class="flex items-center gap-1 rounded-xl border border-input/70 bg-background/40 p-1"
            aria-label="Filter visitors"
          >
            {#each visitorFilters as filter (filter.value)}
              <button
                type="button"
                aria-pressed={visitorFilter === filter.value}
                onclick={() => (visitorFilter = filter.value)}
                class={"rounded-lg px-3 py-1.5 text-xs font-medium transition " +
                  (visitorFilter === filter.value
                    ? "bg-primary/15 text-primary shadow-sm"
                    : "text-muted hover:bg-secondary/70 hover:text-foreground")}
              >
                {filter.label}
              </button>
            {/each}
          </div>
        </div>
        {#if filteredVisitors.length}
          <ul class="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
            {#each filteredVisitors as visitor (visitor.ip)}
              <li
                class="group rounded-2xl border border-input/70 bg-background/45 p-3 transition hover:border-primary/30 hover:bg-background/75 sm:p-4"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="flex min-w-0 items-start gap-3">
                    <div
                      class={"mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border " +
                        (visitor.banned
                          ? "border-destructive/25 bg-destructive/10 text-destructive"
                          : "border-primary/20 bg-primary/10 text-primary")}
                    >
                      <ShieldCheck size="17" />
                    </div>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onclick={() => openVisitor(visitor)}
                          class="truncate font-mono text-sm font-medium underline decoration-primary/35 underline-offset-4 transition hover:text-primary"
                          title="View this visitor's activity history"
                        >
                          {visitorTitle(visitor)}
                        </button>
                        <span
                          class={"inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.68rem] font-medium " +
                            (visitor.active
                              ? "border-green-500/20 bg-green-500/10 text-green-300"
                              : "border-input bg-secondary/60 text-muted")}
                        >
                          <span
                            class={"size-1.5 rounded-full " +
                              (visitor.active ? "bg-green-400" : "bg-muted")}
                          ></span>
                          {visitor.active ? "Active" : "Seen before"}
                        </span>
                        {#if visitor.banned}
                          <span class="rounded-full border border-destructive/20 bg-destructive/10 px-2 py-0.5 text-[0.68rem] font-medium text-destructive">
                            Blocked
                          </span>
                        {/if}
                      </div>
                      <p class="mt-1 text-xs text-muted">
                        {visitorSubtitle(visitor)}
                      </p>
                      {#if visitor.profiles?.length}
                        <p class="mt-1 break-words text-xs text-primary">
                          Accounts: {visitor.profiles
                            .map((profile) => `@${profile.username} (${profile.displayName})`)
                            .join(", ")}
                        </p>
                      {/if}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onclick={() =>
                      updateBan(visitor.banned ? "unban" : "ban", visitor.ip)}
                    class={"h-9 shrink-0 rounded-xl border px-3 text-xs font-semibold transition disabled:opacity-50 " +
                      (visitor.banned
                        ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
                        : "border-destructive/25 bg-destructive/10 text-destructive hover:bg-destructive/20")}
                  >
                    {visitor.banned ? "Unblock" : "Block"}
                  </button>
                </div>
                <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-input/50 pt-2.5">
                  <p class="text-[0.68rem] text-muted">
                    First seen {new Date(visitor.firstSeen).toLocaleString()}
                    <span class="mx-1.5 text-primary/50">•</span>
                    Last seen {new Date(visitor.lastSeen).toLocaleString()}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onclick={() => editName(visitor)}
                    class="text-[0.7rem] font-medium text-muted underline underline-offset-2 transition hover:text-primary disabled:opacity-50"
                  >
                    {visitor.name ? "Edit label" : "Add label"}
                  </button>
                </div>
                {#if editingIp === visitor.ip}
                  <form
                    onsubmit={(event) => saveName(event, visitor)}
                    class="mt-3 flex flex-col gap-2 rounded-xl border border-primary/15 bg-primary/[0.04] p-2 sm:flex-row"
                  >
                    <input
                      bind:value={nameDraft}
                      maxlength="48"
                      aria-label={`Admin name for ${visitor.ip}`}
                      class="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background/70 px-3 text-xs outline-none focus:border-primary"
                      placeholder="Optional admin label"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      class="h-9 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                    >
                      Save label
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onclick={() => (editingIp = "")}
                      class="h-9 rounded-lg border border-input px-3 text-xs transition hover:bg-secondary disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </form>
                {/if}
              </li>
            {/each}
          </ul>
        {:else}
          <div
            class="rounded-2xl border border-dashed border-input/80 bg-background/30 p-6 text-center"
          >
            <p class="text-sm font-medium">
              {visitors.length
                ? "No visitors match this search."
                : "No visitors recorded yet."}
            </p>
            <p class="mt-1 text-xs text-muted">
              Visitor history starts as people access this server.
            </p>
            {#if visitorSearch || visitorFilter !== "all"}
              <button
                type="button"
                onclick={() => {
                  visitorSearch = "";
                  visitorFilter = "all";
                }}
                class="mt-3 text-xs font-medium text-primary underline underline-offset-2"
              >
                Clear filters
              </button>
            {/if}
          </div>
        {/if}

        <section
          class="rounded-2xl border border-destructive/15 bg-destructive/[0.035] p-3 sm:p-4"
        >
          <div class="mb-3">
            <h3 class="text-sm font-semibold">Block an IP manually</h3>
            <p class="mt-0.5 text-xs text-muted">
              Use this when the address is not in visitor history.
            </p>
          </div>
          <form
            onsubmit={(event) => {
              event.preventDefault();
              updateBan("ban", ip.trim());
            }}
            class="flex flex-col gap-2 sm:flex-row"
          >
            <input
              bind:value={ip}
              type="text"
              autocomplete="off"
              maxlength="45"
              aria-label="IP address to block"
              required
              class="h-10 min-w-0 flex-1 rounded-xl border border-input/80 bg-background/70 px-3 font-mono text-sm outline-none transition focus:border-destructive/50 focus:ring-2 focus:ring-destructive/10"
              placeholder="Enter IPv4 or IPv6 address"
            />
            <button
              type="submit"
              disabled={busy}
              class="h-10 rounded-xl border border-destructive/25 bg-destructive/10 px-4 text-sm font-semibold text-destructive transition hover:bg-destructive/20 disabled:opacity-50"
            >
              {busy ? "Working..." : "Block IP"}
            </button>
          </form>
        </section>

        <div class="flex items-end justify-between gap-3">
          <div>
            <h3 class="font-medium">Blocked addresses</h3>
            <p class="mt-0.5 text-xs text-muted">
              {bans.length} active block{bans.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        {#if bans.length}
          <ul class="flex max-h-48 flex-col gap-2 overflow-y-auto pr-1">
            {#each bans as ban (ban.ip)}
              <li
                class="flex items-center justify-between gap-3 rounded-2xl border border-destructive/15 bg-destructive/[0.035] px-3 py-3"
              >
                <div class="min-w-0">
                  <p class="truncate text-sm font-medium">
                    {visitorTitle({ ...ban, profiles: ban.profiles || [] })}
                  </p>
                  <p class="mt-0.5 text-xs text-muted">
                    Blocked {new Date(ban.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Unblock ${visitorTitle({ ...ban, profiles: ban.profiles || [] })}`}
                  onclick={() => updateBan("unban", ban.ip)}
                  class="h-8 shrink-0 rounded-lg border border-primary/25 bg-primary/10 px-3 text-xs font-semibold text-primary transition hover:bg-primary/20 disabled:opacity-50"
                >
                  Unblock
                </button>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="rounded-2xl border border-dashed border-input/80 p-5 text-center text-sm text-muted">
            No IP addresses are blocked right now.
          </p>
        {/if}
        {/if}
      </div>
    {/if}

        </div>
  {/if}

  {#if error}
    <p role="alert" class="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">
      {error}
    </p>
  {/if}
  </section>
</dialog>
