<script setup lang="ts">
withDefaults(defineProps<{
  question: string
  tone?: 'light' | 'dark'
  floating?: boolean
  label?: string
  hint?: string
}>(), {
  tone: 'light',
  floating: false,
  label: '随堂投票',
  hint: '',
})
</script>

<template>
  <div class="poll" :class="[`poll--${tone}`, { 'poll--float': floating }]">
    <span class="poll__tag"><i class="poll__dot" />{{ label }}</span>
    <span class="poll__q">{{ question }}</span>
    <span v-if="hint" class="poll__hint">{{ hint }}</span>
  </div>
</template>

<style scoped>
.poll {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 4px 13px 4px 5px;
  border-radius: 999px;
  font-family: var(--lc-sans);
  line-height: 1.2;
  white-space: nowrap;
  color: var(--lc-fg);
}

.poll--light {
  background: #fff2d8;
  border: 1px solid rgba(164, 95, 0, 0.22);
  box-shadow: 0 4px 14px rgba(164, 95, 0, 0.07);
}

.poll--dark {
  background: rgba(255, 178, 36, 0.12);
  border: 1px solid rgba(255, 178, 36, 0.32);
}

.poll--float {
  position: absolute;
  top: 1px;
  right: 0;
  z-index: 5;
}

.poll__tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 999px;
  background: var(--lc-ink);
  color: var(--lc-cream);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.poll--dark .poll__tag {
  background: var(--lc-amber);
  color: var(--lc-ink);
}

.poll__dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  animation: lc-pulse 2.2s ease-in-out infinite;
}

.poll__q {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.poll__hint {
  font-size: 9.5px;
  color: var(--lc-fg-soft);
}
</style>
