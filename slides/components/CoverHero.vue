<script setup lang="ts">
const CX = 165
const CY = 190
const ORBIT_R = 118
const OUTER_R = 142

function point(angleDeg: number, r: number) {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: CX + Math.cos(rad) * r,
    y: CY + Math.sin(rad) * r,
  }
}

function arcPath(from: number, to: number, r: number) {
  const a = point(from, r)
  const b = point(to, r)
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`
}

const arcs = [
  { d: arcPath(-84, 23, ORBIT_R), color: '#FF6B4A', marker: 'lc-cov-coral' },
  { d: arcPath(41, 139, ORBIT_R), color: '#FFB224', marker: 'lc-cov-amber' },
  { d: arcPath(157, 263, ORBIT_R), color: '#2FB89B', marker: 'lc-cov-mint' },
]

const stops = [
  {
    no: '01',
    name: 'Token',
    sub: '语言变成数字',
    color: '#FF8A70',
    pos: point(-90, ORBIT_R),
    cls: 'top',
  },
  {
    no: '02',
    name: '预测',
    sub: '接龙与注意力',
    color: '#FFB224',
    pos: point(32, ORBIT_R),
    cls: 'br',
  },
  {
    no: '03',
    name: '行动',
    sub: 'Agent 与 MCP',
    color: '#2FB89B',
    pos: point(148, ORBIT_R),
    cls: 'bl',
  },
]
</script>

<template>
  <div class="cover">
    <div class="cover__stage">
      <svg class="cover__svg" viewBox="0 0 330 380" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="lc-cov-sun" x1="86" y1="116" x2="242" y2="266" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#FFC44F" />
            <stop offset="0.55" stop-color="#FFA72E" />
            <stop offset="1" stop-color="#FF6B4A" />
          </linearGradient>
          <radialGradient id="lc-cov-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#FF6B4A" stop-opacity="0.38" />
            <stop offset="0.55" stop-color="#FF8A4A" stop-opacity="0.14" />
            <stop offset="1" stop-color="#FF6B4A" stop-opacity="0" />
          </radialGradient>
          <marker
            id="lc-cov-coral"
            viewBox="0 0 10 10"
            refX="7.2"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M 1 1.2 L 9 5 L 1 8.8 Z" fill="#FF6B4A" />
          </marker>
          <marker
            id="lc-cov-amber"
            viewBox="0 0 10 10"
            refX="7.2"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M 1 1.2 L 9 5 L 1 8.8 Z" fill="#FFB224" />
          </marker>
          <marker
            id="lc-cov-mint"
            viewBox="0 0 10 10"
            refX="7.2"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M 1 1.2 L 9 5 L 1 8.8 Z" fill="#2FB89B" />
          </marker>
        </defs>

        <!-- celestial instrument rings -->
        <circle :cx="CX" :cy="CY" :r="OUTER_R + 16" stroke="rgba(246,241,231,0.07)" stroke-dasharray="1 7" />
        <circle :cx="CX" :cy="CY" :r="OUTER_R" stroke="rgba(246,241,231,0.15)" />
        <circle
          :cx="CX"
          :cy="CY"
          :r="OUTER_R"
          stroke="rgba(246,241,231,0.32)"
          stroke-width="6"
          stroke-dasharray="1.1 8.7"
        />
        <circle :cx="CX" :cy="CY" r="94" stroke="rgba(246,241,231,0.12)" stroke-dasharray="2.4 7" />
        <circle :cx="CX" :cy="CY" :r="ORBIT_R" stroke="rgba(246,241,231,0.07)" />

        <!-- journey arcs -->
        <path
          v-for="arc in arcs"
          :key="arc.marker"
          :d="arc.d"
          :stroke="arc.color"
          stroke-width="1.8"
          stroke-linecap="round"
          :marker-end="`url(#${arc.marker})`"
        />

        <!-- sun -->
        <circle :cx="CX" :cy="CY" r="112" fill="url(#lc-cov-glow)" />
        <circle :cx="CX" :cy="CY" r="55" fill="url(#lc-cov-sun)" class="cover__sun-disc" />
        <circle :cx="CX" :cy="CY" r="47" stroke="rgba(18,37,30,0.15)" />
        <path
          :d="`M ${CX - 37} ${CY - 27} A 46 46 0 0 1 ${CX + 12} ${CY - 44}`"
          stroke="rgba(255,252,246,0.55)"
          stroke-width="1.4"
          stroke-linecap="round"
        />

        <!-- orbit stops -->
        <g v-for="stop in stops" :key="stop.no">
          <circle :cx="stop.pos.x" :cy="stop.pos.y" r="15" :fill="stop.color" fill-opacity="0.17" />
          <circle :cx="stop.pos.x" :cy="stop.pos.y" r="11" stroke="rgba(246,241,231,0.28)" />
          <circle :cx="stop.pos.x" :cy="stop.pos.y" r="7" :fill="stop.color" />
        </g>
      </svg>

      <div class="cover__sun">
        <span class="cover__sun-cn">大模型</span>
        <span class="cover__sun-en">从词到行动</span>
      </div>

      <div v-for="stop in stops" :key="stop.no" class="cover__stop" :class="`cover__stop--${stop.cls}`" :style="{ '--stop': stop.color }">
        <div class="cover__stop-head">
          <span class="cover__stop-no">{{ stop.no }}</span>
          <strong class="cover__stop-name">{{ stop.name }}</strong>
        </div>
        <span class="cover__stop-sub">{{ stop.sub }}</span>
      </div>

      <div class="cover__caption">
        TODAY'S ROUTE · TOKEN → PREDICTION → ACTION
      </div>
    </div>
  </div>
</template>

<style scoped>
.cover {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.cover__stage {
  position: relative;
  width: 330px;
  height: 380px;
  flex: none;
}

.cover__svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.cover__sun-disc {
  filter: drop-shadow(0 16px 34px rgba(255, 107, 74, 0.36));
}

.cover__sun {
  position: absolute;
  left: 165px;
  top: 190px;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  text-align: center;
  color: #12251e;
  pointer-events: none;
}

.cover__sun-cn {
  font-family: var(--lc-serif);
  font-size: 21px;
  font-weight: 660;
  letter-spacing: 0.02em;
  line-height: 1;
}

.cover__sun-en {
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 620;
  letter-spacing: 0.17em;
  line-height: 1;
  color: rgba(18, 37, 30, 0.68);
}

.cover__stop {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 2px;
  white-space: nowrap;
}

.cover__stop--top {
  left: 50%;
  top: 0;
  transform: translateX(-50%);
  align-items: center;
}

.cover__stop--br {
  left: 250px;
  top: 280px;
  align-items: flex-start;
}

.cover__stop--bl {
  right: 250px;
  top: 280px;
  align-items: flex-end;
  text-align: right;
}

.cover__stop-head {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.cover__stop-no {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 760;
  letter-spacing: 0.16em;
  color: var(--stop);
}

.cover__stop-name {
  font-family: var(--lc-serif);
  font-size: 18px;
  font-weight: 600;
  line-height: 1.2;
  color: #f7f2e8;
}

.cover__stop-sub {
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 450;
  letter-spacing: 0.08em;
  line-height: 1.4;
  color: rgba(246, 241, 231, 0.52);
}

.cover__caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  text-align: center;
  font-family: var(--lc-latin);
  font-size: 7.2px;
  font-weight: 680;
  letter-spacing: 0.24em;
  color: rgba(246, 241, 231, 0.36);
}
</style>
