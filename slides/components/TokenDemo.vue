<script setup lang="ts">
const tokens = [
  { text: '小', id: '13024', color: '#C54828', tint: 'rgba(255, 107, 74, 0.14)' },
  { text: '猫', id: '22917', color: '#C54828', tint: 'rgba(255, 107, 74, 0.14)' },
  { text: '没有', id: '20034', color: '#9A5A00', tint: 'rgba(255, 178, 36, 0.18)' },
  { text: '跳', id: '8841', color: '#0D7A68', tint: 'rgba(47, 184, 155, 0.14)' },
  { text: '到', id: '4120', color: '#2259C9', tint: 'rgba(59, 130, 246, 0.11)' },
  { text: '桌子', id: '16552', color: '#0D7A68', tint: 'rgba(47, 184, 155, 0.14)' },
  { text: '上', id: '6893', color: '#9A5A00', tint: 'rgba(255, 178, 36, 0.18)' },
  { text: '。', id: '18114', color: 'rgba(18, 37, 30, 0.62)', tint: 'rgba(18, 37, 30, 0.06)' },
]

const vector = [0.21, -0.08, 0.44, 0.12, -0.31, 0.67, -0.15, 0.28]
const MAX_ABS = 0.67
const PLOT_H = 76
const BASELINE = 50

function barHeight(v: number): number {
  return 8 + (Math.abs(v) / MAX_ABS) * 32
}

function barPosition(v: number): Record<string, string> {
  return v >= 0
    ? { bottom: `${PLOT_H - BASELINE}px` }
    : { top: `${BASELINE}px` }
}

function fmt(v: number): string {
  return v < 0 ? `−${Math.abs(v).toFixed(2)}` : v.toFixed(2)
}
</script>

<template>
  <div class="token-demo">
    <section class="specimen">
      <header class="specimen__head">
        <span class="ove"><i class="ove__dot" />① 切分 Token <em>→</em> ② 查词表 ID</span>
        <span class="specimen__count">8 tokens · 1 句话</span>
      </header>
      <div class="seq">
        <div
          v-for="(t, i) in tokens"
          :key="i"
          class="tok"
          :style="{ '--c': t.color, '--tint': t.tint }"
        >
          <span class="tok__idx">{{ i }}</span>
          <span class="tok__chip">{{ t.text }}</span>
          <span class="tok__id"><i>#</i>{{ t.id }}</span>
        </div>
      </div>
      <footer class="specimen__foot">
        <span>文字被切成小块，每一块都在词表里有一个编号。</span>
        <span>示意编号 · 不同模型的词表与编号不同</span>
      </footer>
    </section>

    <div class="bottom">
      <section class="vector">
        <header class="vector__head">
          <div>
            <span class="ove ove--dark">③ 映射为向量 · EMBEDDING</span>
            <h3>从编号，到一串可计算的数字</h3>
          </div>
          <span class="vector__badge">猫 <i>#22917</i></span>
        </header>
        <div class="bars" aria-hidden="true">
          <div v-for="(v, i) in vector" :key="i" class="bar">
            <div class="bar__plot">
              <span class="bar__zero" :style="{ top: `${BASELINE}px` }" />
              <span
                class="bar__fill"
                :class="v >= 0 ? 'is-pos' : 'is-neg'"
                :style="{ height: `${barHeight(v)}px`, ...barPosition(v) }"
              />
            </div>
            <span class="bar__val">{{ fmt(v) }}</span>
          </div>
        </div>
        <p class="vector__note">
          <span>向量是这个词的「坐标」</span>
          意思相近的词，向量也彼此靠近。<i>示意数值</i>
        </p>
      </section>

      <section class="insight">
        <span class="ove">TOKEN 101</span>
        <h3>Token，不是字，也不是词</h3>
        <div class="ex">
          <span class="ex__word">小猫</span>
          <i>→</i>
          <span class="ex__chips"><b>小</b><b>猫</b></span>
          <em>2 个 token</em>
        </div>
        <div class="ex">
          <span class="ex__word">桌子</span>
          <i>→</i>
          <span class="ex__chips"><b>桌子</b></span>
          <em>1 个 token</em>
        </div>
        <p class="insight__note">
          它是词表里的常见片段，长度介于字和词之间；英文也会被拆开，比如 unbelievable → un · believ · able。
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.token-demo {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.ove {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 740;
  letter-spacing: 0.16em;
  line-height: 1.2;
  text-transform: uppercase;
  color: var(--lc-fg-faint);
  white-space: nowrap;
}

.ove__dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--lc-coral);
}

.ove em {
  font-style: normal;
  color: var(--lc-coral-text);
  letter-spacing: 0;
}

.ove--dark {
  color: rgba(246, 241, 231, 0.48);
}

.specimen {
  flex: none;
  box-sizing: border-box;
  padding: 12px 18px 10px;
  border-radius: 16px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(60% 120% at 100% 0%, rgba(255, 178, 36, 0.1), transparent 65%),
    var(--lc-surface-2);
  box-shadow: 0 12px 28px rgba(18, 37, 30, 0.05);
}

.specimen__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 13px;
}

.specimen__count {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 720;
  letter-spacing: 0.17em;
  color: var(--lc-fg-faint);
  text-transform: uppercase;
}

.seq {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  margin-top: 9px;
  padding: 0 6px;
}

.tok {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.tok__idx {
  font-family: var(--lc-latin);
  font-size: 7.5px;
  font-weight: 720;
  letter-spacing: 0.08em;
  line-height: 1;
  color: var(--c);
  opacity: 0.85;
}

.tok__chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 46px;
  padding: 5px 12px 6px;
  border-radius: 11px;
  background: var(--tint);
  box-shadow: inset 0 0 0 1px rgba(18, 37, 30, 0.055);
  font-family: var(--lc-serif);
  font-size: 27px;
  font-weight: 600;
  line-height: 1.16;
  letter-spacing: 0.02em;
  color: var(--lc-fg);
  white-space: nowrap;
}

.tok__id {
  font-family: var(--lc-latin);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.02em;
  line-height: 1.2;
  color: rgba(18, 37, 30, 0.72);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.tok__id i {
  font-style: normal;
  font-weight: 500;
  color: var(--c);
  opacity: 0.7;
  margin-right: 1px;
}

.specimen__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed rgba(18, 37, 30, 0.11);
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 430;
  line-height: 1.3;
  color: rgba(18, 37, 30, 0.5);
}

.specimen__foot span:last-child {
  color: rgba(18, 37, 30, 0.38);
  white-space: nowrap;
}

.bottom {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 1.08fr 0.92fr;
  gap: 11px;
}

.vector {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 13px 16px 11px;
  border-radius: 16px;
  color: #f6f1e7;
  background:
    radial-gradient(90% 110% at 100% 0%, rgba(255, 107, 74, 0.2), transparent 58%),
    linear-gradient(140deg, #142a22 0%, #0f211b 100%);
  display: flex;
  flex-direction: column;
}

.vector__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.vector__head h3 {
  margin: 6px 0 0;
  font-family: var(--lc-serif);
  font-size: 16px;
  font-weight: 560;
  line-height: 1.3;
  letter-spacing: 0.005em;
  color: #f7f2e8;
}

.vector__badge {
  flex: none;
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(246, 241, 231, 0.1);
  font-family: var(--lc-serif);
  font-size: 12px;
  font-weight: 560;
  color: #f7f2e8;
  white-space: nowrap;
}

.vector__badge i {
  font-family: var(--lc-latin);
  font-style: normal;
  font-size: 8px;
  font-weight: 620;
  letter-spacing: 0.04em;
  color: rgba(246, 241, 231, 0.5);
}

.bars {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  align-items: end;
  gap: 6px;
  margin-top: 6px;
  padding: 0 4px;
}

.bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.bar__plot {
  position: relative;
  width: 100%;
  height: 76px;
}

.bar__zero {
  position: absolute;
  left: -2px;
  right: -2px;
  height: 1px;
  background: rgba(246, 241, 231, 0.16);
}

.bar__fill {
  position: absolute;
  left: 50%;
  width: 13px;
  transform: translateX(-50%);
  border-radius: 4px;
}

.bar__fill.is-pos {
  background: linear-gradient(180deg, #ffb224 0%, #ff6b4a 100%);
  box-shadow: 0 0 16px rgba(255, 140, 70, 0.22);
}

.bar__fill.is-neg {
  background: linear-gradient(180deg, #5fd4bc 0%, rgba(47, 184, 155, 0.5) 100%);
}

.bar__val {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 620;
  letter-spacing: 0.01em;
  line-height: 1;
  color: rgba(246, 241, 231, 0.58);
  font-variant-numeric: tabular-nums;
}

.vector__note {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: auto 0 0;
  padding-top: 8px;
  border-top: 1px solid rgba(246, 241, 231, 0.1);
  font-family: var(--lc-sans);
  font-size: 10.5px;
  line-height: 1.45;
  color: rgba(246, 241, 231, 0.66);
}

.vector__note span {
  flex: none;
  color: #ffc65a;
  font-weight: 560;
}

.vector__note i {
  margin-left: auto;
  flex: none;
  font-style: normal;
  font-size: 8px;
  color: rgba(246, 241, 231, 0.32);
  letter-spacing: 0.05em;
}

.insight {
  box-sizing: border-box;
  padding: 13px 15px 11px;
  border-radius: 16px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background: var(--lc-surface);
  display: flex;
  flex-direction: column;
}

.insight h3 {
  margin: 6px 0 0;
  font-family: var(--lc-serif);
  font-size: 17px;
  font-weight: 590;
  line-height: 1.3;
  letter-spacing: 0.005em;
  color: var(--lc-fg);
}

.ex {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 8px;
  white-space: nowrap;
}

.ex__word {
  font-family: var(--lc-serif);
  font-size: 14px;
  font-weight: 560;
  color: var(--lc-fg);
}

.ex > i {
  font-style: normal;
  font-family: var(--lc-latin);
  font-size: 10px;
  color: rgba(18, 37, 30, 0.35);
}

.ex__chips {
  display: inline-flex;
  gap: 4px;
}

.ex__chips b {
  padding: 2px 7px;
  border-radius: 7px;
  background: rgba(18, 37, 30, 0.06);
  font-family: var(--lc-sans);
  font-size: 11.5px;
  font-weight: 560;
  line-height: 1.4;
  color: var(--lc-fg);
}

.ex em {
  margin-left: auto;
  font-family: var(--lc-sans);
  font-style: normal;
  font-size: 9.5px;
  font-weight: 520;
  color: rgba(18, 37, 30, 0.48);
}

.insight__note {
  margin: auto 0 0;
  padding-top: 8px;
  border-top: 1px dashed rgba(18, 37, 30, 0.12);
  font-family: var(--lc-sans);
  font-size: 10px;
  font-weight: 420;
  line-height: 1.58;
  color: rgba(18, 37, 30, 0.56);
}
</style>
