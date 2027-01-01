<script setup lang="ts">
interface Token {
  text: string
  w: number
  highlight?: boolean
  dim?: boolean
}

const tokens: Token[] = [
  { text: '小猫', w: 62, highlight: true },
  { text: '没有', w: 62 },
  { text: '跳', w: 36 },
  { text: '到', w: 36 },
  { text: '桌子', w: 62 },
  { text: '上', w: 36 },
  { text: '，', w: 24, dim: true },
  { text: '因为', w: 62 },
  { text: '它', w: 54, highlight: true },
  { text: '太', w: 36 },
  { text: '累', w: 36 },
  { text: '了', w: 36 },
  { text: '。', w: 24, dim: true },
]

const START_X = 8
const BASELINE = 216
const ORIGIN_INDEX = 8

let cursor = START_X
const laidOut = tokens.map((token, index) => {
  const x = cursor
  cursor += token.w
  return {
    ...token,
    index,
    x,
    cx: x + token.w / 2,
    center: token.text === '小猫' || token.text === '它',
  }
})

const origin = laidOut[ORIGIN_INDEX]

const arcs = [
  { target: '小猫', weight: '0.64', color: '#FF6B4A', width: 5, height: 98, badgeBg: '#FF6B4A', badgeFg: '#12251E' },
  { target: '桌子', weight: '0.14', color: '#FFB224', width: 3, height: 64, badgeBg: '#FFC65A', badgeFg: '#5A3700' },
  { target: '因为', weight: '0.10', color: '#2FB89B', width: 2.3, height: 34, badgeBg: '#8FDDCD', badgeFg: '#0C4F42' },
  { target: '没有', weight: '0.05', color: '#3B82F6', width: 1.7, height: 24, badgeBg: '#BBD2FF', badgeFg: '#1E3A8A' },
].map((arc) => {
  const target = laidOut.find(t => t.text === arc.target)!
  const startX = origin.cx
  const endX = target.cx
  const controlX = (startX + endX) / 2
  const controlY = 190 - 2 * arc.height
  return {
    ...arc,
    x: endX,
    d: `M ${startX} 190 Q ${controlX} ${controlY} ${endX} 190`,
  }
})

const notes = [
  {
    over: 'CONTEXT',
    title: '同一个词，不同的意思',
    text: '同一个「它」，上一句可能指小猫，也可能指桌子。含义由上下文动态决定。',
    color: '#C54828',
    tint: 'rgba(255, 107, 74, 0.11)',
  },
  {
    over: 'WEIGHTS',
    title: '注意力：此刻该看谁',
    text: '每个词回头给相关词打分，把更多信息从更重要的地方搬过来。',
    color: '#9A5A00',
    tint: 'rgba(255, 178, 36, 0.15)',
  },
  {
    over: 'MULTI-HEAD',
    title: '很多双眼睛，同时在看',
    text: '有的头盯指代，有的头看语法与语义；一层层叠加成理解。',
    color: '#0D7A68',
    tint: 'rgba(47, 184, 155, 0.12)',
  },
]
</script>

<template>
  <div class="attn">
    <section class="panel">
      <header class="panel__head">
        <div class="panel__q">
          <span class="panel__q-mark">“它”</span>
          <strong>指的是谁？</strong>
        </div>
        <div class="panel__legend">
          <i />从「它」回看的注意力权重 · 线越粗，看得越用力
        </div>
      </header>

      <div class="panel__stage">
        <svg viewBox="0 0 590 280" class="viz" role="img" aria-label="“它”对前文各词的注意力权重示意">
          <defs>
            <linearGradient id="lc-attn-wash" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#FFB224" stop-opacity="0.1" />
              <stop offset="1" stop-color="#FFB224" stop-opacity="0" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="590" height="280" rx="12" fill="url(#lc-attn-wash)" />

          <!-- highlighted token plates -->
          <g v-for="t in laidOut.filter(t => t.center)" :key="t.index">
            <rect
              :x="t.x + 1"
              y="187"
              :width="t.w - 2"
              height="38"
              rx="10"
              fill="rgba(255, 107, 74, 0.11)"
              stroke="rgba(255, 107, 74, 0.22)"
              stroke-width="1"
            />
          </g>

          <!-- attention arcs -->
          <g fill="none" stroke-linecap="round">
            <path
              v-for="arc in [...arcs].reverse()"
              :key="arc.target"
              :d="arc.d"
              :stroke="arc.color"
              :stroke-width="arc.width"
              :opacity="arc.target === '小猫' ? 0.95 : 0.8"
            />
          </g>

          <!-- arc origin marker -->
          <circle :cx="origin.cx" cy="190" r="3.4" fill="#FF6B4A" />
          <circle :cx="origin.cx" cy="190" r="7" fill="none" stroke="rgba(255, 107, 74, 0.35)" />

          <!-- target dots -->
          <g v-for="arc in arcs" :key="arc.target">
            <circle :cx="arc.x" cy="190" r="4.6" :fill="arc.color" />
            <circle :cx="arc.x" cy="190" r="8" :fill="arc.color" opacity="0.18" />
          </g>

          <!-- sentence (type is styled in CSS: UnoCSS attributify would otherwise
               turn numeric `font-size` presentation attributes into utilities) -->
          <g class="sentence">
            <text
              v-for="t in laidOut"
              :key="t.index"
              class="sentence__tok"
              :class="{ 'is-hl': t.highlight, 'is-dim': t.dim }"
              :x="t.cx"
              :y="BASELINE"
              :fill="t.highlight ? '#C54828' : t.dim ? 'rgba(18,37,30,0.48)' : '#12251E'"
            >{{ t.text }}</text>
          </g>

          <!-- weights -->
          <g v-for="arc in arcs" :key="`w-${arc.target}`">
            <rect :x="arc.x - 18" y="236" width="36" height="19" rx="9.5" :fill="arc.badgeBg" />
            <text
              :x="arc.x"
              y="249.2"
              class="wtext"
              :fill="arc.badgeFg"
            >{{ arc.weight }}</text>
          </g>

          <!-- other tokens -->
          <text x="465" y="266" class="other">其余 0.07 分散在几个词上</text>
        </svg>
      </div>

      <footer class="panel__foot">
        <span>读法：「它」把最多注意力给了「小猫」，也回头看「桌子」与「因为」。</span>
        <span>权重为示意</span>
      </footer>
    </section>

    <aside class="notes">
      <article
        v-for="(n, i) in notes"
        :key="n.over"
        class="note"
        :style="{ '--c': n.color, '--tint': n.tint }"
      >
        <div class="note__top">
          <span class="note__over">{{ n.over }}</span>
          <span class="note__idx">0{{ i + 1 }}</span>
        </div>
        <h3>{{ n.title }}</h3>
        <p>{{ n.text }}</p>
      </article>
    </aside>
  </div>
</template>

<style scoped>
.attn {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1.66fr) minmax(0, 1fr);
  gap: 15px;
}

.panel {
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 11px 14px 8px;
  border-radius: 16px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(80% 90% at 100% 0%, rgba(255, 178, 36, 0.1), transparent 62%),
    var(--lc-surface-2);
  box-shadow: 0 12px 28px rgba(18, 37, 30, 0.05);
}

.panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: none;
}

.panel__q {
  display: flex;
  align-items: baseline;
  gap: 5px;
  font-family: var(--lc-serif);
  line-height: 1;
  white-space: nowrap;
}

.panel__q-mark {
  font-size: 17px;
  font-weight: 680;
  color: var(--lc-coral-text);
}

.panel__q strong {
  font-size: 15px;
  font-weight: 600;
  color: var(--lc-fg);
}

.panel__legend {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 450;
  letter-spacing: 0.03em;
  color: var(--lc-fg-faint);
  white-space: nowrap;
}

.panel__legend i {
  width: 18px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--lc-coral), var(--lc-amber));
}

.panel__stage {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
}

.viz {
  display: block;
  width: 100%;
  height: auto;
  max-height: 100%;
  overflow: visible;
}

.sentence {
  font-family: 'Fraunces Variable', 'Noto Serif SC Variable', 'Noto Serif SC', serif;
  font-size: 25px;
  font-weight: 600;
  text-anchor: middle;
}

.sentence__tok.is-hl {
  font-weight: 700;
}

.wtext {
  font-family: var(--lc-latin);
  font-size: 9.5px;
  font-weight: 750;
  letter-spacing: 0.02em;
  text-anchor: middle;
}

.other {
  font-family: var(--lc-sans);
  font-size: 8.5px;
  text-anchor: middle;
  fill: rgba(18, 37, 30, 0.42);
}

.panel__foot {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 6px;
  border-top: 1px dashed rgba(18, 37, 30, 0.11);
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 430;
  line-height: 1.4;
  color: rgba(18, 37, 30, 0.54);
}

.panel__foot span:last-child {
  flex: none;
  color: rgba(18, 37, 30, 0.36);
}

.notes {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-height: 0;
}

.note {
  position: relative;
  flex: 1 1 0;
  box-sizing: border-box;
  padding: 10px 13px 10px 15px;
  border-radius: 14px;
  border: 1px solid rgba(18, 37, 30, 0.095);
  background:
    radial-gradient(70% 120% at 100% 0%, var(--tint), transparent 65%),
    var(--lc-surface);
  overflow: hidden;
}

.note::before {
  content: '';
  position: absolute;
  left: 0;
  top: 13px;
  bottom: 13px;
  width: 2.5px;
  border-radius: 2px;
  background: var(--c);
  opacity: 0.85;
}

.note__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.note__over {
  font-family: var(--lc-latin);
  font-size: 7.5px;
  font-weight: 760;
  letter-spacing: 0.18em;
  color: var(--c);
}

.note__idx {
  font-family: var(--lc-serif);
  font-size: 11px;
  font-weight: 560;
  font-style: italic;
  color: rgba(18, 37, 30, 0.3);
}

.note h3 {
  margin: 5px 0 0;
  font-family: var(--lc-serif);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 0.005em;
  color: var(--lc-fg);
}

.note p {
  margin: 4px 0 0;
  font-family: var(--lc-sans);
  font-size: 10.5px;
  font-weight: 420;
  line-height: 1.62;
  color: rgba(18, 37, 30, 0.62);
}
</style>
