<script>
  import Nav from "#lib/components/Nav.svelte";
  import Panic from "#lib/components/Panic.svelte";
  import { storage } from "#lib/storage.svelte";

  import "./layout.css";

  let { children } = $props();

  const lightColors = ["#ff5b62", "#ffd166", "#6ee7a4", "#76c9ff", "#c79cff"];
  const christmasLights = Array.from({ length: 25 }, (_, index) => ({
    x: `${(index / 24) * 100}%`,
    y: `${8 + Math.sin((index / 24) * Math.PI) * 12}px`,
    color: lightColors[index % lightColors.length],
    delay: `${(index % 5) * 0.17}s`,
  }));

  storage.loadStorage();
</script>

{#if storage.isLoaded}
  {#if storage.theme === "Christmas"}
    <div class="christmas-scene" aria-hidden="true">
      <div class="christmas-aurora aurora-green"></div>
      <div class="christmas-aurora aurora-blue"></div>
      <div class="christmas-lights">
        {#each christmasLights as light}
          <span
            class="christmas-light"
            style={`--light-x: ${light.x}; --light-y: ${light.y}; --light-color: ${light.color}; --light-delay: ${light.delay}`}
          ></span>
        {/each}
      </div>

      <svg class="christmas-moon" viewBox="0 0 120 120">
        <defs>
          <radialGradient id="moonGlow">
            <stop offset="60%" stop-color="#fff5ce" stop-opacity=".42" />
            <stop offset="100%" stop-color="#fff5ce" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="moonSurface" x1="20%" y1="10%" x2="85%" y2="95%">
            <stop offset="0%" stop-color="#fffdf3" />
            <stop offset="55%" stop-color="#e5e5dd" />
            <stop offset="100%" stop-color="#b9c3d2" />
          </linearGradient>
          <radialGradient id="moonShade" cx="30%" cy="25%" r="80%">
            <stop offset="35%" stop-color="#fff" stop-opacity=".18" />
            <stop offset="100%" stop-color="#72829a" stop-opacity=".25" />
          </radialGradient>
          <clipPath id="moonClip">
            <circle cx="60" cy="60" r="38" />
          </clipPath>
        </defs>
        <circle class="moon-halo" cx="60" cy="60" r="58" />
        <circle class="moon-orbit" cx="60" cy="60" r="47" />
        <circle class="moon-disc" cx="60" cy="60" r="38" />
        <g clip-path="url(#moonClip)">
          <circle class="moon-surface-shade" cx="60" cy="60" r="38" />
          <path class="moon-maria" d="M37 39q8-10 15-2t-1 13q-4 8-12 3t-2-14Zm31 12q13-8 17 2t-4 14q-8 5-13-3t0-13Zm-22 20q8-7 13 0t-2 10q-8 4-12-2t1-8Z" />
          <circle class="moon-crater" cx="43" cy="38" r="6" />
          <circle class="moon-crater" cx="70" cy="43" r="3.5" />
          <circle class="moon-crater moon-crater-large" cx="68" cy="62" r="9" />
          <circle class="moon-crater" cx="42" cy="67" r="4.5" />
          <circle class="moon-crater" cx="82" cy="76" r="3.5" />
          <circle class="moon-crater" cx="54" cy="82" r="2.5" />
          <circle class="moon-crater" cx="83" cy="53" r="2" />
          <circle class="moon-crater" cx="34" cy="54" r="2" />
        </g>
        <circle class="moon-star moon-star-one" cx="13" cy="37" r="2" />
        <path class="moon-star moon-star-two" d="m103 25 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" />
        <path class="moon-star moon-star-three" d="m19 88 1.5 3.5L24 93l-3.5 1.5L19 98l-1.5-3.5L14 93l3.5-1.5L19 88Z" />
      </svg>

      <svg class="christmas-tree" viewBox="0 0 240 390">
        <defs>
          <linearGradient id="treeCanopyGradient" x1="25%" y1="0%" x2="78%" y2="100%">
            <stop offset="0%" stop-color="#35a86e" />
            <stop offset="48%" stop-color="#19784f" />
            <stop offset="100%" stop-color="#0b493a" />
          </linearGradient>
          <linearGradient id="treeTrunkGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#70432f" />
            <stop offset="50%" stop-color="#bd8051" />
            <stop offset="100%" stop-color="#75452f" />
          </linearGradient>
        </defs>
        <path
          class="tree-star"
          d="m120 5 10 21 24 3-17 16 4 24-21-12-21 12 4-24-17-16 24-3 10-21Z"
        />
        <path
          class="tree-canopy"
          d="M120 43 78 112h28l-53 77h34l-69 99h69l-17 42h100l-17-42h69l-69-99h34l-53-77h28L120 43Z"
        />
        <path class="tree-trunk" d="M103 328h34v52h-34z" />
        <path class="tree-garland" d="M91 139c16 17 42 17 58 0m-81 67c29 24 73 24 104 0m-140 77c47 29 99 29 146 0" />
        <circle class="tree-ornament ornament-red" cx="105" cy="124" r="7" />
        <circle class="tree-ornament ornament-gold" cx="141" cy="158" r="7" />
        <circle class="tree-ornament ornament-blue" cx="78" cy="194" r="7" />
        <circle class="tree-ornament ornament-red" cx="156" cy="213" r="8" />
        <circle class="tree-ornament ornament-gold" cx="107" cy="235" r="8" />
        <circle class="tree-ornament ornament-blue" cx="184" cy="271" r="7" />
        <circle class="tree-ornament ornament-red" cx="68" cy="283" r="8" />
        <circle class="tree-ornament ornament-gold" cx="133" cy="307" r="8" />
      </svg>

      <svg class="christmas-presents" viewBox="0 0 360 190">
        <defs>
          <linearGradient id="giftRedGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f16b69" />
            <stop offset="100%" stop-color="#a92342" />
          </linearGradient>
          <linearGradient id="giftGreenGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#45b981" />
            <stop offset="100%" stop-color="#126245" />
          </linearGradient>
          <linearGradient id="giftBlueGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#75c5ec" />
            <stop offset="100%" stop-color="#315f9d" />
          </linearGradient>
        </defs>
        <g class="gift gift-one">
          <path d="M19 93h102v78H19z" class="gift-box gift-red" />
          <path d="M10 80h120v22H10z" class="gift-lid gift-red" />
          <path d="M64 80h16v91H64z" class="gift-ribbon gift-gold" />
          <path d="M72 80c-42 2-47-37-23-37 18 0 23 37 23 37Zm0 0c42 2 47-37 23-37-18 0-23 37-23 37Z" class="gift-bow gift-gold" />
        </g>
        <g class="gift gift-two">
          <path d="M137 70h113v101H137z" class="gift-box gift-green" />
          <path d="M128 56h131v23H128z" class="gift-lid gift-green" />
          <path d="M185 56h17v115h-17z" class="gift-ribbon gift-red" />
          <path d="M193 56c-43 3-47-37-22-37 18 0 22 37 22 37Zm0 0c43 3 47-37 22-37-18 0-22 37-22 37Z" class="gift-bow gift-red" />
        </g>
        <g class="gift gift-three">
          <path d="M271 103h72v68h-72z" class="gift-box gift-blue" />
          <path d="M264 91h86v20h-86z" class="gift-lid gift-blue" />
          <path d="M300 91h14v80h-14z" class="gift-ribbon gift-gold" />
          <path d="M307 91c-31 2-34-27-16-27 13 0 16 27 16 27Zm0 0c31 2 34-27 16-27-13 0-16 27-16 27Z" class="gift-bow gift-gold" />
        </g>
      </svg>
    </div>
    <div class="christmas-village-foreground" aria-hidden="true">
      <svg class="christmas-houses" viewBox="0 0 800 180">
        <defs>
          <linearGradient id="houseWallGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#395978" />
            <stop offset="100%" stop-color="#1b304c" />
          </linearGradient>
          <linearGradient id="houseRoofGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#314862" />
            <stop offset="100%" stop-color="#101e34" />
          </linearGradient>
        </defs>
        <g class="winter-house house-small">
          <path class="house-roof" d="m22 92 77-62 78 62H22Z" />
          <path class="house-body" d="M37 88h124v78H37z" />
          <path class="house-door" d="M88 118h28v48H88z" />
          <path class="house-window" d="M51 105h22v22H51zM125 105h22v22h-22z" />
          <path class="house-snow" d="m17 93 82-68 83 68-7 7-76-61-75 61-7-7Z" />
          <path class="house-base-snow" d="M20 168h162l18 8H5z" />
        </g>
        <g class="winter-house house-tall">
          <path class="house-roof" d="m196 75 84-68 86 68h-23l-63-49-61 49h-23Z" />
          <path class="house-body" d="M220 73h120v93H220z" />
          <path class="house-door" d="M267 117h29v49h-29z" />
          <path class="house-window" d="M233 92h23v23h-23zM306 92h23v23h-23z" />
          <path class="house-snow" d="m189 77 91-73 93 73-7 8-86-67-84 67-7-8Z" />
          <path class="house-base-snow" d="M206 168h148l19 8H190z" />
        </g>
        <g class="winter-house house-small">
          <path class="house-roof" d="m400 99 68-55 71 55H400Z" />
          <path class="house-body" d="M417 95h106v71H417z" />
          <path class="house-door" d="M458 120h25v46h-25z" />
          <path class="house-window" d="M430 108h19v19h-19zM491 108h19v19h-19z" />
          <path class="house-snow" d="m394 100 74-61 76 61-7 7-69-54-67 54-7-7Z" />
          <path class="house-base-snow" d="M405 168h130l17 8H390z" />
        </g>
        <g class="winter-house house-tall">
          <path class="house-roof" d="m566 86 77-62 79 62h-21l-58-45-56 45h-21Z" />
          <path class="house-body" d="M588 83h111v83H588z" />
          <path class="house-door" d="M630 117h27v49h-27z" />
          <path class="house-window" d="M600 101h21v21h-21zM666 101h21v21h-21z" />
          <path class="house-snow" d="m559 88 84-68 86 68-7 8-79-61-77 61-7-8Z" />
          <path class="house-base-snow" d="M577 168h134l18 8H560z" />
        </g>
      </svg>
      <svg class="christmas-people" viewBox="0 0 320 170">
        <defs>
          <linearGradient id="personRedGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f36a63" />
            <stop offset="100%" stop-color="#b43a48" />
          </linearGradient>
          <linearGradient id="personGreenGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#45b981" />
            <stop offset="100%" stop-color="#1c644d" />
          </linearGradient>
          <linearGradient id="personBlueGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#72b9ee" />
            <stop offset="100%" stop-color="#365e9a" />
          </linearGradient>
        </defs>
        <g class="winter-person person-red">
          <path class="person-leg" d="m33 119-5 34m27-34 7 34" />
          <path class="person-arm" d="m31 83-14 25m31-25 16 22" />
          <path class="person-coat" d="M29 79q14-12 28 0l6 40q-20 12-40 0l6-40Z" />
          <path class="person-scarf" d="M29 88q14 10 29 0l-2 8q-13 9-28 0l1-8Z" />
          <circle class="person-skin" cx="43" cy="58" r="16" />
          <path class="person-hair" d="M27 58q0-19 16-19t16 19H27Z" />
          <path class="person-hat person-hat-red" d="M25 51q18-17 36 0l-3 7H28l-3-7Z" />
          <circle class="person-hat-pom" cx="43" cy="35" r="5" />
          <circle class="person-eye" cx="38" cy="59" r="1.7" />
          <circle class="person-eye" cx="49" cy="59" r="1.7" />
        </g>
        <g class="winter-person person-green">
          <path class="person-leg" d="m142 119-4 34m27-34 6 34" />
          <path class="person-arm" d="m140 82-15 24m31-24 17 20" />
          <path class="person-coat" d="M138 78q14-12 28 0l7 41q-21 12-42 0l7-41Z" />
          <path class="person-scarf" d="M138 87q14 10 28 0v8q-14 9-29 0l1-8Z" />
          <circle class="person-skin" cx="152" cy="57" r="16" />
          <path class="person-hair" d="M136 57q0-19 16-19t16 19h-32Z" />
          <path class="person-hat person-hat-green" d="M134 50q18-17 36 0l-3 7h-30l-3-7Z" />
          <circle class="person-hat-pom" cx="152" cy="34" r="5" />
          <circle class="person-eye" cx="147" cy="58" r="1.7" />
          <circle class="person-eye" cx="158" cy="58" r="1.7" />
        </g>
        <g class="winter-person person-blue">
          <path class="person-leg" d="m253 119-5 34m27-34 7 34" />
          <path class="person-arm" d="m251 83-15 25m31-25 16 21" />
          <path class="person-coat" d="M249 79q14-12 28 0l7 40q-21 12-42 0l7-40Z" />
          <path class="person-scarf" d="M249 88q14 10 29 0l-2 8q-13 9-28 0l1-8Z" />
          <circle class="person-skin" cx="263" cy="58" r="16" />
          <path class="person-hair" d="M247 58q0-19 16-19t16 19h-32Z" />
          <path class="person-hat person-hat-blue" d="M245 51q18-17 36 0l-3 7h-30l-3-7Z" />
          <circle class="person-hat-pom" cx="263" cy="35" r="5" />
          <circle class="person-eye" cx="258" cy="59" r="1.7" />
          <circle class="person-eye" cx="269" cy="59" r="1.7" />
        </g>
      </svg>
      <svg class="christmas-sleigh" viewBox="0 0 500 190">
        <path class="sleigh-rein" d="M321 89C268 58 190 44 108 63" />
        <g class="sleigh-reindeer" transform="translate(230 0) scale(-1 1)">
          <path class="reindeer-tail" d="m48 83-16-7 7 15" />
          <path
            class="reindeer-body"
            d="M43 83q20-24 58-15 25 6 39 28-18 25-57 21-35-3-45-21Z"
          />
          <path
            class="reindeer-neck"
            d="M119 91q13-20 17-44 3-15 18-15 17 1 19 18l-7 26-21 7-13 28Z"
          />
          <path
            class="reindeer-head"
            d="M148 39q19-16 38-1l12 15-9 13-26-3-12-10Z"
          />
          <path class="reindeer-ear" d="m155 37-8-13q16 0 22 12" />
          <path class="reindeer-antler" d="m164 34-4-18m3 10-12-8m13 13 10-14m-9 10 13-4" />
          <path class="reindeer-antler" d="m178 34 1-19m0 9 10-9m-10 15 14-3" />
          <path class="reindeer-legs" d="m55 111-5 34h12l7-31m14 4 1 27h12l5-30m14-7 11 29h11l-8-39" />
          <path class="reindeer-harness" d="M121 71q15 9 29 2m-8-24q-6 23 4 38m-28-14 17 6" />
          <circle class="reindeer-nose" cx="193" cy="53" r="5" />
          <circle class="reindeer-eye" cx="177" cy="43" r="2.5" />
        </g>
        <g class="sleigh-body">
          <path class="sleigh-seat" d="m302 83 4-34q2-12 15-13h45q14 2 19 17l7 31Z" />
          <path d="M255 86q74 7 137-13l18 11-17 37q-48 24-112 6-26-7-37-41Z" />
          <path class="sleigh-trim" d="M258 91q72 12 145-10m-118 43q50 14 99-5" />
          <path class="sleigh-runner" d="M270 126q24 29 91 26 44-1 57-23m-149-2q-10 8-7 16 4 8 18 8" />
          <circle class="sleigh-medallion" cx="282" cy="105" r="6" />
          <circle class="sleigh-medallion" cx="398" cy="91" r="6" />
        </g>
        <g class="santa">
          <path class="santa-coat" d="M326 68q11-17 34-13 18 4 23 27l-9 19h-53l-7-17Z" />
          <path class="santa-trim" d="M318 87h57m-44-31 10 42m15-42-5 42" />
          <circle class="santa-face" cx="344" cy="38" r="15" />
          <path class="santa-beard" d="M330 41q14 5 28 0l8 13-10 13-18-3-12-13Z" />
          <path class="santa-hat" d="m329 29 5-18q17-13 34 3l-5 18q-16-7-34-3Z" />
          <path class="santa-hat-trim" d="M328 29q19-8 37 2" />
          <circle class="santa-hat-pom" cx="369" cy="15" r="5" />
          <circle class="santa-eye" cx="339" cy="38" r="2" />
          <path class="santa-arm" d="m324 70-18 12 15 8" />
          <circle class="santa-hand" cx="321" cy="90" r="4" />
        </g>
        <path
          class="sleigh-sparkle"
          d="m218 42 4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9Zm224 30 3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6Z"
        />
      </svg>
    </div>
  {:else if storage.theme === "Halloween"}
    <div class="seasonal-scene halloween-scene" aria-hidden="true">
      <svg class="seasonal-art" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="halloweenMoon">
            <stop offset="0%" stop-color="#fff5d5" />
            <stop offset="78%" stop-color="#f6bd75" />
            <stop offset="100%" stop-color="#df8650" />
          </radialGradient>
          <radialGradient id="halloweenGlow">
            <stop offset="0%" stop-color="#ff9d38" stop-opacity=".3" />
            <stop offset="100%" stop-color="#ff9d38" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="pumpkinSkin" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffb347" />
            <stop offset="55%" stop-color="#f47724" />
            <stop offset="100%" stop-color="#b83d25" />
          </linearGradient>
        </defs>
        <circle class="halloween-halo" cx="1010" cy="145" r="180" />
        <circle class="halloween-moon" cx="1010" cy="145" r="72" />
        <g class="halloween-bat bat-one" transform="translate(760 150) scale(1.1)">
          <path d="M0 20 7 3l14 12 13-14 3 19q13-9 25-2-9 22-27 17l-9-8-10 9Q-4 44-13 22q7-7 23-2Z" />
        </g>
        <g class="halloween-bat bat-two" transform="translate(900 330) scale(.7)">
          <path d="M0 20 7 3l14 12 13-14 3 19q13-9 25-2-9 22-27 17l-9-8-10 9Q-4 44-13 22q7-7 23-2Z" />
        </g>
        <g class="halloween-bat bat-three" transform="translate(540 280) scale(.55)">
          <path d="M0 20 7 3l14 12 13-14 3 19q13-9 25-2-9 22-27 17l-9-8-10 9Q-4 44-13 22q7-7 23-2Z" />
        </g>
        <g class="halloween-ghost" transform="translate(310 475)">
          <path d="M0-57c-32 0-51 26-51 58v56l17-12 17 13 17-13 17 13 17-13 17 12V1C51-31 32-57 0-57Z" />
          <ellipse cx="-18" cy="0" rx="5" ry="8" />
          <ellipse cx="18" cy="0" rx="5" ry="8" />
          <path class="ghost-mouth" d="M-8 22q8-11 16 0" />
        </g>
        <g class="haunted-house" transform="translate(625 755)">
          <path class="haunted-house-body" d="M-122 0v-93l47 25v-68l75 48 73-48v68l49-25V0Z" />
          <path class="haunted-house-window" d="M-76-63h24v30h-24zm129 0h24v30H53z" />
          <path class="haunted-house-door" d="M-14 0v-52q14-21 28 0V0Z" />
        </g>
        <g class="halloween-pumpkin pumpkin-left" transform="translate(128 697)">
          <path class="pumpkin-stem" d="M-9-70q-2-24 13-35 7 20 1 37Z" />
          <path class="pumpkin-body" d="M0-76c-26-24-65-5-70 28-8 43 23 72 70 70 47 2 78-27 70-70C65-81 26-100 0-76Z" />
          <path class="pumpkin-ridge" d="M0-76q-24 34-17 96m17-96q24 34 17 96" />
          <path class="pumpkin-face" d="m-40-35 24 11-22 8Zm80 0-24 11 22 8ZM-28 14q28-30 56 0-28 39-56 0Z" />
        </g>
        <g class="halloween-pumpkin pumpkin-right" transform="translate(1082 740) scale(.72)">
          <path class="pumpkin-stem" d="M-9-70q-2-24 13-35 7 20 1 37Z" />
          <path class="pumpkin-body" d="M0-76c-26-24-65-5-70 28-8 43 23 72 70 70 47 2 78-27 70-70C65-81 26-100 0-76Z" />
          <path class="pumpkin-ridge" d="M0-76q-24 34-17 96m17-96q24 34 17 96" />
        </g>
      </svg>
    </div>
  {:else if storage.theme === "Thanksgiving"}
    <div class="seasonal-scene thanksgiving-scene" aria-hidden="true">
      <svg class="seasonal-art" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="autumnPumpkin" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffc16a" />
            <stop offset="55%" stop-color="#df7a32" />
            <stop offset="100%" stop-color="#9b4229" />
          </linearGradient>
          <linearGradient id="autumnLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f1b84e" />
            <stop offset="100%" stop-color="#c84f2d" />
          </linearGradient>
        </defs>
        <g class="autumn-leaf leaf-one" transform="translate(150 210) rotate(-34)">
          <path d="M0 36C-48 12-43-34 2-62 40-30 44 14 0 36Z" />
          <path class="leaf-vein" d="M0 36 2-54m0 54-22-31m22 13 22-27" />
        </g>
        <g class="autumn-leaf leaf-two" transform="translate(1020 230) rotate(24)">
          <path d="M0 36C-48 12-43-34 2-62 40-30 44 14 0 36Z" />
          <path class="leaf-vein" d="M0 36 2-54m0 54-22-31m22 13 22-27" />
        </g>
        <g class="autumn-leaf leaf-three" transform="translate(890 460) rotate(-20) scale(.7)">
          <path d="M0 36C-48 12-43-34 2-62 40-30 44 14 0 36Z" />
          <path class="leaf-vein" d="M0 36 2-54m0 54-22-31m22 13 22-27" />
        </g>
        <g class="autumn-leaf leaf-four" transform="translate(300 510) rotate(28) scale(.55)">
          <path d="M0 36C-48 12-43-34 2-62 40-30 44 14 0 36Z" />
          <path class="leaf-vein" d="M0 36 2-54m0 54-22-31m22 13 22-27" />
        </g>
        <g class="harvest-turkey" transform="translate(590 770)">
          <path class="turkey-feathers" d="M-20-33q-78-84-83-8 4 25 44 38-42-34-18-48 27-9 57 42-26-77 9-83 33 0 28 68 19-72 49-60 28 17-9 80 37-48 59-28 17 26-37 60-49 14-50 13Z" />
          <ellipse class="turkey-body" cx="0" cy="-2" rx="36" ry="48" />
          <circle class="turkey-head" cx="0" cy="-55" r="20" />
          <path class="turkey-beak" d="m-4-48 17 5-15 7Z" />
          <path class="turkey-wattle" d="M14-49q17 7 4 18-8-2-8-9Z" />
          <circle class="turkey-eye" cx="7" cy="-59" r="2.5" />
          <path class="turkey-leg" d="m-15 40-6 15m6-7-10 2m10-2 8 4m15-12 6 15m-6-7-10 2m10-2 8 4" />
        </g>
        <g class="thanksgiving-pumpkin" transform="translate(1080 747) scale(.8)">
          <path class="pumpkin-stem" d="M-8-73q-2-24 13-35 7 20 1 37Z" />
          <path class="pumpkin-body" d="M0-76c-26-24-65-5-70 28-8 43 23 72 70 70 47 2 78-27 70-70C65-81 26-100 0-76Z" />
          <path class="pumpkin-ridge" d="M0-76q-24 34-17 96m17-96q24 34 17 96" />
        </g>
        <g class="thanksgiving-pumpkin" transform="translate(110 766) scale(.55)">
          <path class="pumpkin-stem" d="M-8-73q-2-24 13-35 7 20 1 37Z" />
          <path class="pumpkin-body" d="M0-76c-26-24-65-5-70 28-8 43 23 72 70 70 47 2 78-27 70-70C65-81 26-100 0-76Z" />
          <path class="pumpkin-ridge" d="M0-76q-24 34-17 96m17-96q24 34 17 96" />
        </g>
      </svg>
    </div>
  {/if}
  <Panic />
  <Nav />
  {@render children()}
{/if}
