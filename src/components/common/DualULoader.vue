<template>
  <span ref="rootRef" class="du-loader" :style="loaderStyle" role="status" :aria-label="label">
    <svg width="0" height="0" class="du-defs" aria-hidden="true">
      <defs>
        <linearGradient :id="`${uid}-grad-a`" x1="8%" y1="0%" x2="74%" y2="86%">
          <stop offset="0%" stop-color="#4AF524" />
          <stop offset="40%" stop-color="#B4FA14" />
          <stop offset="76%" stop-color="#F2F414" />
          <stop offset="100%" stop-color="#F9E21B" />
        </linearGradient>
        <linearGradient :id="`${uid}-grad-b`" x1="16%" y1="0%" x2="72%" y2="100%">
          <stop offset="0%" stop-color="#52E0FA" />
          <stop offset="30%" stop-color="#5BA6FA" />
          <stop offset="58%" stop-color="#807AE7" />
          <stop offset="82%" stop-color="#BA54C0" />
          <stop offset="100%" stop-color="#E53D99" />
        </linearGradient>
        <radialGradient :id="`${uid}-grad-b-hi`" cx="94%" cy="8%" r="64%">
          <stop offset="0%" stop-color="#6688F8" stop-opacity="0.72" />
          <stop offset="55%" stop-color="#628EF8" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#628EF8" stop-opacity="0" />
        </radialGradient>
        <path
          :id="`${uid}-shape`"
          d="M 0 0 H 85 V 66 A 42.5 34 0 0 1 0 66 Z"
          transform="translate(15.2, 0) skewX(-12.6)"
          pathLength="360"
        />
      </defs>
    </svg>

    <!-- 01 · Depth Swap (two stacked GPU-composited SVG layers, pure transform + opacity) -->
    <template v-if="variant === 'swap'">
      <svg
        :width="size"
        :height="size"
        viewBox="0 0 200 200"
        class="du-svg du-layer du-swap-a"
        aria-hidden="true"
      >
        <g transform="translate(32, 26) scale(1.04)">
          <use :href="`#${uid}-shape`" :fill="`url(#${uid}-grad-a)`" />
        </g>
      </svg>
      <svg
        :width="size"
        :height="size"
        viewBox="0 0 200 200"
        class="du-svg du-layer du-swap-b"
        aria-hidden="true"
      >
        <g transform="translate(68, 60) scale(1.04)">
          <use :href="`#${uid}-shape`" :fill="`url(#${uid}-grad-b)`" />
          <use :href="`#${uid}-shape`" :fill="`url(#${uid}-grad-b-hi)`" />
        </g>
      </svg>
    </template>

    <!-- 04 · Neon Trace & Reveal -->
    <svg
      v-else
      :width="size"
      :height="size"
      viewBox="0 0 200 200"
      class="du-svg"
      aria-hidden="true"
    >
      <g transform="translate(32, 26) scale(1.04)">
        <use
          :href="`#${uid}-shape`"
          fill="rgba(148,163,184,0.08)"
          stroke="rgba(148,163,184,0.22)"
          stroke-width="1.6"
        />
        <g class="du-trace-fa">
          <use :href="`#${uid}-shape`" :fill="`url(#${uid}-grad-a)`" />
        </g>
        <use
          ref="traceMasterRef"
          :href="`#${uid}-shape`"
          class="du-trace-sa"
          fill="none"
          :stroke="`url(#${uid}-grad-a)`"
          stroke-width="5.2"
          stroke-linecap="round"
        />
      </g>
      <g transform="translate(68, 60) scale(1.04)">
        <use
          :href="`#${uid}-shape`"
          fill="rgba(148,163,184,0.08)"
          stroke="rgba(148,163,184,0.22)"
          stroke-width="1.6"
        />
        <g class="du-trace-fb">
          <use :href="`#${uid}-shape`" :fill="`url(#${uid}-grad-b)`" />
          <use :href="`#${uid}-shape`" :fill="`url(#${uid}-grad-b-hi)`" />
        </g>
        <use
          :href="`#${uid}-shape`"
          class="du-trace-sb"
          fill="none"
          :stroke="`url(#${uid}-grad-b)`"
          stroke-width="5.2"
          stroke-linecap="round"
        />
      </g>
    </svg>
  </span>
</template>

<script setup>
import { computed, onUnmounted, ref, useId, watch } from 'vue'

const props = defineProps({
  /** 'swap' = 01 Depth Swap (no rotation) | 'trace' = 04 Neon Trace & Reveal */
  variant: {
    type: String,
    default: 'swap',
    validator: (v) => v === 'swap' || v === 'trace',
  },
  size: {
    type: [Number, String],
    default: 64,
  },
  speed: {
    type: Number,
    default: 1,
  },
  label: {
    type: String,
    default: 'Loading',
  },
  /** When true on variant='trace', accelerates the current cycle to 100% before emitting finish-complete */
  finishing: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['finish-complete'])

const rootRef = ref(null)
const traceMasterRef = ref(null)
let finishTimer = null

// Instance-scoped unique ID to prevent SVG gradient/path ID collisions
const uid = `du-${useId()}`
const loaderStyle = computed(() => {
  const px = typeof props.size === 'number' ? `${props.size}px` : props.size
  return {
    '--du-speed': String(props.speed),
    'width': px,
    'height': px,
  }
})

const clearFinishTimer = () => {
  if (finishTimer) {
    clearTimeout(finishTimer)
    finishTimer = null
  }
}

// 監聽收尾狀態：加速播放當前描邊週期至 100% 後通知外層淡出關閉
watch(
  () => props.finishing,
  (isFinishing) => {
    clearFinishTimer()
    if (props.variant !== 'trace') {
      if (isFinishing) emit('finish-complete')
      return
    }

    const anims = rootRef.value?.getAnimations?.({ subtree: true }) ?? []
    if (!isFinishing) {
      for (const anim of anims) {
        anim.updatePlaybackRate(1)
        if (anim.playState === 'paused') anim.play()
      }
      return
    }

    const finish = () => {
      for (const anim of anims) anim.pause()
      emit('finish-complete')
    }

    if (anims.length === 0) {
      emit('finish-complete')
      return
    }

    const masterAnim = traceMasterRef.value?.getAnimations?.()[0] ?? anims[0]
    const timing = masterAnim.effect?.getComputedTiming?.()
    const duration = timing?.duration > 0 ? timing.duration : 2800
    const remainingAnimMs = Math.max(0, (1 - (timing?.progress ?? 0)) * duration)

    if (remainingAnimMs <= 20) {
      finish()
      return
    }

    // Target ~200-480ms wall time so the trace & solid reveal finish crisply without abrupt cutoff
    const rate = Math.min(5.5, Math.max(2.2, remainingAnimMs / 460))
    for (const anim of anims) anim.updatePlaybackRate(rate)

    finishTimer = setTimeout(
      () => {
        finishTimer = null
        finish()
      },
      Math.max(16, remainingAnimMs / rate)
    )
  }
)

onUnmounted(clearFinishTimer)
</script>

<style scoped>
.du-loader {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
}

.du-defs {
  position: absolute;
  pointer-events: none;
}

.du-svg {
  overflow: visible;
  display: block;
}

.du-layer {
  position: absolute;
  inset: 0;
  will-change: transform, opacity;
  transform-origin: center;
}

.du-swap-a {
  animation: duSwapA calc(2.2s / var(--du-speed, 1)) cubic-bezier(0.65, 0, 0.35, 1) infinite;
}

.du-swap-b {
  animation: duSwapB calc(2.2s / var(--du-speed, 1)) cubic-bezier(0.65, 0, 0.35, 1) infinite;
}

.du-trace-sa,
.du-trace-sb {
  stroke-dasharray: 360;
  opacity: 0;
}

.du-trace-sa {
  stroke-dashoffset: 360;
  animation: duTraceSA calc(2.8s / var(--du-speed, 1)) cubic-bezier(0.6, 0, 0.2, 1) infinite both;
}

.du-trace-sb {
  stroke-dashoffset: -360;
  animation: duTraceSB calc(2.8s / var(--du-speed, 1)) cubic-bezier(0.6, 0, 0.2, 1) infinite both;
}

.du-trace-fa,
.du-trace-fb {
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0.05;
  transform: scale(0.96);
}

.du-trace-fa {
  animation: duTraceFill calc(2.8s / var(--du-speed, 1)) ease-in-out infinite both;
}

.du-trace-fb {
  animation: duTraceFill calc(2.8s / var(--du-speed, 1)) ease-in-out
    calc(0.18s / var(--du-speed, 1)) infinite both;
}

@keyframes duSwapA {
  0%,
  10% {
    transform: translate3d(0%, 0%, 0) scale(1);
    opacity: 1;
  }
  32% {
    transform: translate3d(-9%, -6%, 0) scale(0.92);
    opacity: 0.92;
  }
  52%,
  62% {
    transform: translate3d(18%, 17%, 0) scale(1.03);
    opacity: 1;
  }
  84% {
    transform: translate3d(9%, 7%, 0) scale(0.95);
    opacity: 0.94;
  }
  100% {
    transform: translate3d(0%, 0%, 0) scale(1);
    opacity: 1;
  }
}

@keyframes duSwapB {
  0%,
  10% {
    transform: translate3d(0%, 0%, 0) scale(1);
    opacity: 1;
  }
  32% {
    transform: translate3d(9%, 6%, 0) scale(1.04);
    opacity: 1;
  }
  52%,
  62% {
    transform: translate3d(-18%, -17%, 0) scale(0.96);
    opacity: 0.94;
  }
  84% {
    transform: translate3d(-9%, -7%, 0) scale(1.02);
    opacity: 1;
  }
  100% {
    transform: translate3d(0%, 0%, 0) scale(1);
    opacity: 1;
  }
}

@keyframes duTraceSA {
  0% {
    stroke-dashoffset: 360;
    opacity: 0;
  }
  8% {
    opacity: 0.5;
  }
  42% {
    stroke-dashoffset: 0;
    opacity: 1;
  }
  72% {
    stroke-dashoffset: 0;
    opacity: 0.35;
  }
  100% {
    stroke-dashoffset: -360;
    opacity: 0;
  }
}

@keyframes duTraceSB {
  0%,
  10% {
    stroke-dashoffset: -360;
    opacity: 0;
  }
  18% {
    opacity: 0.5;
  }
  52% {
    stroke-dashoffset: 0;
    opacity: 1;
  }
  78% {
    stroke-dashoffset: 0;
    opacity: 0.35;
  }
  100% {
    stroke-dashoffset: 360;
    opacity: 0;
  }
}

@keyframes duTraceFill {
  0%,
  34% {
    opacity: 0.05;
    transform: scale(0.96);
  }
  56%,
  72% {
    opacity: 1;
    transform: scale(1);
  }
  94%,
  100% {
    opacity: 0.05;
    transform: scale(0.97);
  }
}

@media (prefers-reduced-motion: reduce) {
  .du-swap-a,
  .du-swap-b,
  .du-trace-sa,
  .du-trace-sb,
  .du-trace-fa,
  .du-trace-fb {
    animation-duration: 6s !important;
  }
}
</style>
