<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 18 })
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.1" stroke="currentColor" stroke-width="1.15" stroke-opacity="0.72" />
    <circle cx="12" cy="12" r="3.2" fill="#FF6B4A" />
    <path d="M12 0.9V3.5M12 20.5V23.1M0.9 12H3.5M20.5 12H23.1" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.8" />
    <path d="M4.15 4.15L6 6M18 18L19.85 19.85M19.85 4.15L18 6M6 18L4.15 19.85" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-opacity="0.4" />
  </svg>
</template>
