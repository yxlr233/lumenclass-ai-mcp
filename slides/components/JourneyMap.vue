<script setup lang="ts">
const stations = [
  {
    no: '01',
    step: '第一站 · 看见语言',
    name: 'Token',
    tagline: '语言，先变成数字',
    desc: '文字切成小块，查表编号，再映射成向量。',
    question: '模型眼里的文字，长什么样？',
    tags: ['Token', '词表', '向量'],
    color: '#FF6B4A',
    ink: '#C54828',
    tint: 'rgba(255, 107, 74, 0.12)',
  },
  {
    no: '02',
    step: '第二站 · 学会预测',
    name: '预测 × 注意力',
    tagline: '一个一个词，接成一句话',
    desc: '每一步为下一个词打分；注意力让词与词彼此看见。',
    question: '下一个词，为什么偏偏是它？',
    tags: ['概率', '采样', '注意力'],
    color: '#FFB224',
    ink: '#9A5A00',
    tint: 'rgba(255, 178, 36, 0.16)',
  },
  {
    no: '03',
    step: '第三站 · 开始行动',
    name: 'Agent × MCP',
    tagline: '从会接话，到会帮忙',
    desc: '围绕目标调用工具、读取反馈；MCP 把连接标准化。',
    question: 'AI 怎么从「说」走到「做」？',
    tags: ['循环', '工具', 'MCP'],
    color: '#2FB89B',
    ink: '#0D7A68',
    tint: 'rgba(47, 184, 155, 0.12)',
  },
  {
    no: '04',
    step: '第四站 · 安全同行',
    name: '护栏',
    tagline: '能力越大，边界越重要',
    desc: '事实要核查，权限要最小，过程要可观察、可回滚。',
    question: '我们该在哪儿踩刹车？',
    tags: ['事实', '权限', '回滚'],
    color: '#3B82F6',
    ink: '#2259C9',
    tint: 'rgba(59, 130, 246, 0.1)',
  },
]
</script>

<template>
  <div class="journey">
    <div class="journey__head">
      <span class="journey__overline">TODAY'S ROUTE · 四站学习地图</span>
      <span class="journey__meta">45 MIN <i /> 4 STOPS</span>
    </div>

    <div class="journey__rail" aria-hidden="true">
      <span class="journey__line" />
      <div v-for="s in stations" :key="s.no" class="journey__node" :style="{ '--c': s.color, '--ink': s.ink }">
        <span>{{ s.no }}</span>
      </div>
    </div>

    <div class="journey__cards">
      <article
        v-for="s in stations"
        :key="s.no"
        class="jcard"
        :style="{ '--c': s.color, '--ink': s.ink, '--tint': s.tint }"
      >
        <span class="jcard__ghost" aria-hidden="true">{{ s.no }}</span>
        <div class="jcard__step"><i />{{ s.step }}</div>
        <h3 class="jcard__name">{{ s.name }}</h3>
        <p class="jcard__tagline">{{ s.tagline }}</p>
        <p class="jcard__desc">{{ s.desc }}</p>
        <p class="jcard__q"><span>?</span>{{ s.question }}</p>
        <div class="jcard__tags">
          <span v-for="tag in s.tags" :key="tag">{{ tag }}</span>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.journey {
  --jgap: 13px;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.journey__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 13px;
  margin-bottom: 7px;
  flex: none;
}

.journey__overline,
.journey__meta {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 720;
  letter-spacing: 0.19em;
  line-height: 1;
  color: var(--lc-fg-faint);
}

.journey__meta {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.journey__meta i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--lc-coral);
}

.journey__rail {
  position: relative;
  flex: none;
  height: 38px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--jgap);
  align-items: center;
}

.journey__line {
  position: absolute;
  left: calc((100% - 3 * var(--jgap)) / 8);
  right: calc((100% - 3 * var(--jgap)) / 8);
  top: 50%;
  height: 1px;
  background: linear-gradient(
    90deg,
    rgba(255, 107, 74, 0.5),
    rgba(255, 178, 36, 0.55),
    rgba(47, 184, 155, 0.55),
    rgba(59, 130, 246, 0.45)
  );
}

.journey__node {
  position: relative;
  z-index: 1;
  justify-self: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--c);
  border: 4px solid #f8f4ec;
  box-shadow:
    0 0 0 1px rgba(18, 37, 30, 0.13),
    0 5px 14px rgba(18, 37, 30, 0.11);
  color: #12251e;
  font-family: var(--lc-serif);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: lining-nums tabular-nums;
  line-height: 1;
}

.journey__cards {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--jgap);
  margin-top: 6px;
}

.jcard {
  position: relative;
  height: 100%;
  box-sizing: border-box;
  padding: 15px 14px 13px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(95% 55% at 100% 0%, var(--tint), transparent 72%),
    linear-gradient(180deg, rgba(255, 253, 248, 0.97), rgba(250, 247, 240, 0.94));
  box-shadow: 0 12px 28px rgba(18, 37, 30, 0.055);
}

.jcard::before {
  content: '';
  position: absolute;
  left: 15px;
  top: 0;
  width: 34px;
  height: 3px;
  border-radius: 0 0 3px 3px;
  background: var(--c);
}

.jcard__ghost {
  position: absolute;
  right: 4px;
  bottom: -12px;
  font-family: var(--lc-serif);
  font-style: italic;
  font-size: 96px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.04em;
  color: var(--c);
  opacity: 0.1;
  pointer-events: none;
  z-index: 0;
}

.jcard__step {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 620;
  letter-spacing: 0.11em;
  line-height: 1.3;
  color: var(--ink);
  text-transform: uppercase;
  position: relative;
  z-index: 1;
}

.jcard__step i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--c);
  flex: none;
}

.jcard__name {
  margin: 10px 0 0;
  font-family: var(--lc-serif);
  font-size: 26px;
  font-weight: 620;
  line-height: 1.12;
  letter-spacing: -0.015em;
  color: var(--lc-fg);
  white-space: nowrap;
  position: relative;
  z-index: 1;
}

.jcard__tagline {
  margin: 7px 0 0;
  font-family: var(--lc-serif);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.45;
  letter-spacing: 0.01em;
  color: rgba(18, 37, 30, 0.82);
  position: relative;
  z-index: 1;
}

.jcard__desc {
  margin: 8px 0 0;
  font-family: var(--lc-sans);
  font-size: 12px;
  font-weight: 420;
  line-height: 1.7;
  color: rgba(18, 37, 30, 0.63);
  position: relative;
  z-index: 1;
}

.jcard__q {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin: 10px 0 0;
  font-family: var(--lc-serif);
  font-size: 12px;
  font-weight: 520;
  line-height: 1.55;
  color: var(--ink);
  position: relative;
  z-index: 1;
}

.jcard__q span {
  flex: none;
  width: 14px;
  height: 14px;
  margin-top: 1px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--tint);
  font-family: var(--lc-serif);
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
  color: var(--ink);
}

.jcard__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: auto;
  padding-top: 10px;
  position: relative;
  z-index: 1;
}

.jcard__tags span {
  padding: 3px 7px;
  border-radius: 999px;
  background: rgba(18, 37, 30, 0.055);
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 540;
  letter-spacing: 0.04em;
  line-height: 1.3;
  color: rgba(18, 37, 30, 0.62);
  white-space: nowrap;
}
</style>
