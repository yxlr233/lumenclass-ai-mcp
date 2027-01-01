<script setup lang="ts">
// Speaker notes for the LumenClass teaching backend are written as
// `<Notes>…</Notes>` in slides.md. Slidev itself has no such component, so we
// register one that renders nothing on the slide. The server parses the
// original markdown and uses the text for the in-class AI assistant.
</script>

<template>
  <span class="lc-notes" hidden aria-hidden="true"><slot /></span>
</template>

<style scoped>
.lc-notes {
  display: none !important;
}
</style>
