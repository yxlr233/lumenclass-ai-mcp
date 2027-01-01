<script setup lang="ts">
import { computed } from 'vue'
import { useNav } from '@slidev/client'
import LumenMark from './LumenMark.vue'

const props = withDefaults(defineProps<{
  page: number
  section?: string
  tone?: 'light' | 'dark'
  mainClass?: string
  brandLabel?: string
  courseTitle?: string
  courseSubtitle?: string
}>(), {
  section: '',
  tone: 'light',
  mainClass: '',
  brandLabel: 'AI 素养通识课',
  courseTitle: '从 Token 到 Agent',
  courseSubtitle: '大模型如何思考，又如何行动',
})

const nav = useNav()
const total = computed(() => {
  const n = Number(nav.total.value)
  return Number.isFinite(n) && n > 0 ? n : 12
})
const pages = computed(() => Array.from({ length: total.value }, (_, i) => i + 1))
const pageLabel = computed(() => String(props.page).padStart(2, '0'))
const totalLabel = computed(() => String(total.value).padStart(2, '0'))
</script>

<template>
  <div
    class="lc-page"
    :class="[`lc-page--${tone}`, { 'lc-page--cover': page === 1, 'lc-page--final': page === total }]"
  >
    <div class="lc-atmosphere" aria-hidden="true" />

    <header class="lc-top">
      <div class="lc-brand">
        <LumenMark class="lc-brand__mark" />
        <span class="lc-brand__word">LUMENCLASS</span>
        <span class="lc-brand__rule" aria-hidden="true" />
        <span class="lc-brand__cn">{{ brandLabel }}</span>
      </div>
      <div v-if="section" class="lc-section">
        <span class="lc-section__dot" aria-hidden="true" />{{ section }}
      </div>
    </header>

    <main class="lc-main" :class="mainClass">
      <slot />
    </main>

    <footer class="lc-foot">
      <div class="lc-foot__title">
        <span class="lc-foot__course">{{ courseTitle }}</span>
        <span class="lc-foot__sep" aria-hidden="true" />
        <span class="lc-foot__sub">{{ courseSubtitle }}</span>
      </div>
      <div class="lc-foot__right">
        <div class="lc-ticks" aria-hidden="true">
          <span
            v-for="n in pages"
            :key="n"
            :class="{ 'is-past': n < page, 'is-on': n === page }"
          />
        </div>
        <div class="lc-pagecount" :aria-label="`第 ${page} 页，共 ${total} 页`">
          <b>{{ pageLabel }}</b><i>/ {{ totalLabel }}</i>
        </div>
      </div>
    </footer>
  </div>
</template>
