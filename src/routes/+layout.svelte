<script>
  import { onMount } from "svelte";
  import Nav from "#lib/components/Nav.svelte";
  import Panic from "#lib/components/Panic.svelte";
  import { storage } from "#lib/storage.svelte";

  import "./layout.css";

  let { children } = $props();

  storage.loadStorage();

  onMount(() => {
    let activityApiWarningShown = false;
    const reportVisitorActivity = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/__admin/api/activity", {
          method: "POST",
          keepalive: true,
        });
        if (response.status === 404) {
          if (!activityApiWarningShown) {
            console.warn(
              "Visitor history requires the server admin API.",
            );
            activityApiWarningShown = true;
          }
          return;
        }
        if (!response.ok) {
          throw new Error(
            `Visitor activity update failed (${response.status}).`,
          );
        }
      } catch (error) {
        console.error("Could not update visitor activity", error);
      }
    };
    const activityIntervalId = setInterval(
      reportVisitorActivity,
      60_000,
    );
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void reportVisitorActivity();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    void reportVisitorActivity();
    const stopVisitorTracking = () => {
      clearInterval(activityIntervalId);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };

    const startupLoader = document.getElementById("startup-loader");
    if (!startupLoader) return stopVisitorTracking;

    const startedAt = Number(startupLoader.dataset.startedAt);
    const elapsed = Number.isFinite(startedAt)
      ? performance.now() - startedAt
      : 0;
    let removeTimeoutId;
    const leaveTimeoutId = setTimeout(() => {
      startupLoader.classList.add("startup-loader--leaving");
      removeTimeoutId = setTimeout(() => {
        startupLoader.remove();
        window.dispatchEvent(new Event("startup-loader-hidden"));
      }, 300);
    }, Math.max(0, 800 - elapsed));

    return () => {
      clearTimeout(leaveTimeoutId);
      clearTimeout(removeTimeoutId);
      stopVisitorTracking();
    };
  });
</script>

{#if storage.isLoaded}
  <Panic />
  <Nav />
  {@render children()}
{/if}
