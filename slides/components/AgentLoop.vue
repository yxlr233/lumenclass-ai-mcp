<script setup lang="ts">
const CX = 270
const CY = 146
const R = 100

function point(angle: number, r = R) {
  const rad = (angle * Math.PI) / 180
  return { x: CX + Math.cos(rad) * r, y: CY + Math.sin(rad) * r }
}

function arcPath(from: number, to: number, r = R) {
  const a = point(from, r)
  const b = point(to, r)
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`
}

const arcs = [
  { d: arcPath(-78, -12), color: '#FFB224', marker: 'lc-loop-amber' },
  { d: arcPath(12, 78), color: '#3B82F6', marker: 'lc-loop-sky' },
  { d: arcPath(102, 168), color: '#FF6B4A', marker: 'lc-loop-coral' },
  { d: arcPath(192, 258), color: '#2FB89B', marker: 'lc-loop-mint' },
]

const nodes = [
  {
    key: 'goal',
    cn: '目标',
    en: 'GOAL',
    angle: -90,
    color: '#FFB224',
    ink: '#9A5A00',
    tint: 'rgba(255, 178, 36, 0.16)',
    border: 'rgba(154, 90, 0, 0.28)',
  },
  {
    key: 'plan',
    cn: '计划',
    en: 'PLAN',
    angle: 0,
    color: '#3B82F6',
    ink: '#2259C9',
    tint: 'rgba(59, 130, 246, 0.1)',
    border: 'rgba(34, 89, 201, 0.24)',
  },
  {
    key: 'act',
    cn: '工具',
    en: 'ACT',
    angle: 90,
    color: '#FF6B4A',
    ink: '#C54828',
    tint: 'rgba(255, 107, 74, 0.12)',
    border: 'rgba(197, 72, 40, 0.25)',
  },
  {
    key: 'observe',
    cn: '观察',
    en: 'OBSERVE',
    angle: 180,
    color: '#2FB89B',
    ink: '#0D7A68',
    tint: 'rgba(47, 184, 155, 0.12)',
    border: 'rgba(13, 122, 104, 0.24)',
  },
].map(node => ({ ...node, ...point(node.angle) }))

const points = [
  {
    title: '有目标，也有记忆',
    text: '每一步都为同一个目标服务，多步行动不跑偏。',
    color: '#FFB224',
  },
  {
    title: '每一步，都读取反馈',
    text: '工具返回了什么，决定下一步怎么做。',
    color: '#2FB89B',
  },
  {
    title: '会停下来',
    text: '任务完成、失败或需要确认时，把控制权交还给人。',
    color: '#FF6B4A',
  },
]
</script>

<template>
  <div class="agent">
    <div class="agent__left">
      <div class="def">
        <span class="def__over">ONE-SENTENCE DEFINITION</span>
        <div class="def__word">Agent <em>=</em></div>
        <div class="def__eq">
          <span class="is-amber">模型</span>
          <i>+</i>
          <span class="is-coral">工具</span>
          <i>+</i>
          <span class="is-mint">循环控制</span>
        </div>
        <p>大模型是大脑；工具是手和眼睛；循环让它一步步靠近目标。</p>
      </div>

      <div class="points">
        <div v-for="p in points" :key="p.title" class="pt">
          <span class="pt__dot" :style="{ '--c': p.color }" />
          <div class="pt__body">
            <strong>{{ p.title }}</strong>
            <p>{{ p.text }}</p>
          </div>
        </div>
      </div>
    </div>

    <section class="loop">
      <div class="loop__stage">
        <svg viewBox="0 0 540 300" class="loop__svg" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="lc-loop-hub" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stop-color="#1D3D32" />
              <stop offset="0.7" stop-color="#142A22" />
              <stop offset="1" stop-color="#0F211B" />
            </radialGradient>
            <marker id="lc-loop-amber" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto">
              <path d="M 1 1.2 L 9 5 L 1 8.8 Z" fill="#FFB224" />
            </marker>
            <marker id="lc-loop-sky" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto">
              <path d="M 1 1.2 L 9 5 L 1 8.8 Z" fill="#3B82F6" />
            </marker>
            <marker id="lc-loop-coral" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto">
              <path d="M 1 1.2 L 9 5 L 1 8.8 Z" fill="#FF6B4A" />
            </marker>
            <marker id="lc-loop-mint" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto">
              <path d="M 1 1.2 L 9 5 L 1 8.8 Z" fill="#2FB89B" />
            </marker>
          </defs>

          <circle :cx="CX" :cy="CY" r="146" stroke="rgba(18,37,30,0.05)" stroke-dasharray="1 8" />
          <circle :cx="CX" :cy="CY" :r="R" stroke="rgba(18,37,30,0.16)" stroke-dasharray="3.5 6.5" />
          <circle :cx="CX" :cy="CY" r="68" stroke="rgba(18,37,30,0.07)" stroke-dasharray="2 6" />

          <path
            v-for="arc in arcs"
            :key="arc.marker"
            :d="arc.d"
            :stroke="arc.color"
            stroke-width="2.4"
            stroke-linecap="round"
            :marker-end="`url(#${arc.marker})`"
          />

          <circle :cx="CX" :cy="CY" r="58" fill="rgba(255, 107, 74, 0.09)" />
          <circle :cx="CX" :cy="CY" r="50" fill="url(#lc-loop-hub)" stroke="rgba(246,239,226,0.16)" />
          <circle :cx="CX" :cy="CY" r="43" stroke="rgba(255, 178, 36, 0.34)" stroke-width="1" stroke-dasharray="2 4" />
        </svg>

        <div class="hub">
          <span class="hub__en">MODEL</span>
          <strong>大模型</strong>
          <span class="hub__sub">记忆 · 判断</span>
        </div>

        <div
          v-for="n in nodes"
          :key="n.key"
          class="node"
          :style="{
            left: `${n.x}px`,
            top: `${n.y}px`,
            '--c': n.color,
            '--ink': n.ink,
            '--tint': n.tint,
            '--border': n.border,
          }"
        >
          <span class="node__en">{{ n.en }}</span>
          <strong>{{ n.cn }}</strong>
        </div>
      </div>

      <div class="loop__caption">
        <span><i>↺</i> 观察之后调整计划，再试一次</span>
        <span>直到完成，或交还给人确认</span>
      </div>
    </section>
  </div>
</template>

<style scoped>
.agent {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 292px minmax(0, 1fr);
  gap: 17px;
}

.agent__left {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.def {
  box-sizing: border-box;
  padding: 14px 15px 13px;
  border-radius: 16px;
  color: #f6f1e7;
  background:
    radial-gradient(80% 100% at 100% 0%, rgba(255, 107, 74, 0.22), transparent 58%),
    radial-gradient(80% 100% at 0% 100%, rgba(47, 184, 155, 0.12), transparent 60%),
    linear-gradient(145deg, #142a22, #0e201a);
  box-shadow: 0 16px 34px rgba(18, 37, 30, 0.16);
}

.def__over {
  font-family: var(--lc-latin);
  font-size: 7.5px;
  font-weight: 740;
  letter-spacing: 0.19em;
  color: rgba(246, 241, 231, 0.42);
}

.def__word {
  margin-top: 6px;
  font-family: var(--lc-serif);
  font-size: 32px;
  font-weight: 560;
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.015em;
  color: #faf5eb;
}

.def__word em {
  margin-left: 3px;
  font-style: normal;
  font-size: 23px;
  color: var(--lc-amber);
}

.def__eq {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 9px;
  white-space: nowrap;
}

.def__eq span {
  padding: 3px 8px 4px;
  border-radius: 7px;
  font-family: var(--lc-sans);
  font-size: 11.5px;
  font-weight: 660;
  line-height: 1.3;
  letter-spacing: 0.02em;
  color: #12251e;
}

.def__eq .is-amber {
  background: #ffb224;
}

.def__eq .is-coral {
  background: #ff8266;
}

.def__eq .is-mint {
  background: #5fd4bc;
}

.def__eq i {
  font-family: var(--lc-latin);
  font-style: normal;
  font-size: 11px;
  font-weight: 500;
  color: rgba(246, 241, 231, 0.38);
}

.def p {
  margin: 9px 0 0;
  font-family: var(--lc-sans);
  font-size: 10.5px;
  font-weight: 420;
  line-height: 1.65;
  color: rgba(246, 241, 231, 0.62);
}

.points {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: 12px;
}

.pt {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.pt__dot {
  flex: none;
  width: 6px;
  height: 6px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--c);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 16%, transparent);
}

.pt strong {
  display: block;
  font-family: var(--lc-sans);
  font-size: 12px;
  font-weight: 650;
  line-height: 1.4;
  letter-spacing: 0.02em;
  color: var(--lc-fg);
}

.pt p {
  margin: 1px 0 0;
  font-family: var(--lc-sans);
  font-size: 10.2px;
  font-weight: 420;
  line-height: 1.55;
  color: rgba(18, 37, 30, 0.58);
}

.loop {
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 10px 8px;
  border-radius: 18px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(72% 82% at 50% 40%, rgba(255, 178, 36, 0.1), transparent 62%),
    var(--lc-surface-2);
  box-shadow: 0 12px 28px rgba(18, 37, 30, 0.05);
}

.loop__stage {
  position: relative;
  width: 540px;
  height: 300px;
  flex: none;
  max-width: 100%;
}

.loop__svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.hub {
  position: absolute;
  left: 270px;
  top: 146px;
  transform: translate(-50%, -50%);
  width: 92px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
  pointer-events: none;
}

.hub__en {
  font-family: var(--lc-latin);
  font-size: 6.5px;
  font-weight: 720;
  letter-spacing: 0.2em;
  color: rgba(246, 241, 231, 0.42);
}

.hub strong {
  font-family: var(--lc-serif);
  font-size: 18px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.03em;
  color: #f7f2e8;
}

.hub__sub {
  font-family: var(--lc-sans);
  font-size: 8px;
  font-weight: 460;
  letter-spacing: 0.1em;
  color: rgba(246, 241, 231, 0.48);
}

.node {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 88px;
  height: 52px;
  box-sizing: border-box;
  border-radius: 15px;
  border: 1px solid var(--border);
  background: linear-gradient(180deg, rgba(255, 253, 248, 0.98), var(--tint));
  box-shadow: 0 8px 20px rgba(18, 37, 30, 0.09);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  line-height: 1;
}

.node__en {
  font-family: var(--lc-latin);
  font-size: 6.8px;
  font-weight: 760;
  letter-spacing: 0.18em;
  color: var(--ink);
  opacity: 0.85;
}

.node strong {
  font-family: var(--lc-serif);
  font-size: 17px;
  font-weight: 620;
  letter-spacing: 0.05em;
  color: var(--lc-fg);
  white-space: nowrap;
}

.loop__caption {
  flex: none;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 2px;
  padding-top: 8px;
  border-top: 1px dashed rgba(18, 37, 30, 0.11);
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 450;
  line-height: 1.4;
  color: rgba(18, 37, 30, 0.58);
}

.loop__caption i {
  margin-right: 3px;
  font-style: normal;
  font-family: var(--lc-latin);
  color: var(--lc-coral-text);
  font-size: 11px;
}

.loop__caption span:last-child {
  flex: none;
  color: rgba(18, 37, 30, 0.38);
}
</style>
