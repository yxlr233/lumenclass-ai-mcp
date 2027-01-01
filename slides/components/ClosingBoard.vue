<script setup lang="ts">
const keywords = [
  { no: '01', title: 'Token', note: '语言进入模型的入口', color: '#FF8A70' },
  { no: '02', title: '预测 × 注意力', note: '模型如何生成与理解', color: '#FFB224' },
  { no: '03', title: 'Agent × MCP', note: '模型如何行动与连接', color: '#5FD4BC' },
  { no: '04', title: '护栏', note: '能力越大，边界越重要', color: '#8DB7FF' },
]
</script>

<template>
  <div class="ending">
    <section class="quote">
      <div class="quote__top">
        <span class="quote__mark">“</span>
        <span class="quote__over">ONE SENTENCE TO TAKE HOME</span>
      </div>
      <p class="quote__text">
        AI 的每一次回答，<br />
        都是一次受上下文约束的<span class="hl hl--amber">预测</span>；<br />
        而 <span class="hl hl--coral">Agent</span> 把预测变成了<span class="hl hl--mint">行动</span>。
      </p>
      <div class="quote__foot">
        <span class="quote__rule" />
        <span>谢谢 · 愿你对 AI 保持好奇，也保持追问</span>
        <span class="quote__tag">LUMENCLASS · 03</span>
      </div>
    </section>

    <section class="keywords">
      <header class="keywords__head">
        <span class="keywords__over">FOUR KEYWORDS · 四个关键词</span>
        <span class="keywords__hint">今天走过的路</span>
      </header>
      <div class="keywords__grid">
        <article
          v-for="k in keywords"
          :key="k.no"
          class="kw"
          :style="{ '--c': k.color }"
        >
          <span class="kw__no">{{ k.no }}</span>
          <h3>{{ k.title }}</h3>
          <p>{{ k.note }}</p>
        </article>
      </div>
    </section>

    <section class="reflect">
      <div class="reflect__head">
        <span class="reflect__over">AFTER CLASS · 课后思考</span>
        <span class="reflect__badge">想一想</span>
      </div>
      <p class="reflect__q">如果一个 AI 能看、能说、能操作你的屏幕，你最先想让它帮你完成哪件小事？</p>
      <p class="reflect__sub">再想一步：它可能在哪里出错？你准备怎么核对？</p>
    </section>

    <section class="exit">
      <div class="exit__head">
        <span class="exit__tag"><i />随堂投票</span>
        <span class="exit__meta">EXIT POLL · 匿名</span>
      </div>
      <p class="exit__q">今天，哪个部分最让你想继续探索？</p>
      <p class="exit__hint">没有标准答案——兴趣就是最好的下一站。用手机端投出你的答案。</p>
    </section>
  </div>
</template>

<style scoped>
.ending {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 12px 18px;
}

.quote {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  padding: 0 0 0 19px;
  min-width: 0;
}

.quote::before {
  content: '';
  position: absolute;
  left: 0;
  top: 3px;
  bottom: 3px;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(180deg, #ffb224 0%, #ff6b4a 52%, #2fb89b 100%);
  opacity: 0.85;
}

.quote__top {
  display: flex;
  align-items: center;
  gap: 9px;
  flex: none;
}

.quote__mark {
  font-family: var(--lc-serif);
  font-size: 48px;
  font-weight: 600;
  line-height: 0.72;
  height: 28px;
  color: var(--lc-amber);
}

.quote__over {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 740;
  letter-spacing: 0.2em;
  color: rgba(246, 241, 231, 0.44);
}

.quote__text {
  margin: 15px 0 0;
  font-family: var(--lc-serif);
  font-size: 28px;
  font-weight: 520;
  line-height: 1.52;
  letter-spacing: 0.015em;
  color: #fbf6ec;
  text-wrap: pretty;
}

.hl {
  font-weight: 680;
}

.hl--amber {
  color: var(--lc-amber);
}

.hl--coral {
  color: #ff8a70;
}

.hl--mint {
  color: #5fd4bc;
}

.quote__foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding-top: 11px;
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 460;
  letter-spacing: 0.08em;
  color: rgba(246, 241, 231, 0.56);
  white-space: nowrap;
}

.quote__rule {
  width: 18px;
  height: 1px;
  background: var(--lc-coral);
  flex: none;
}

.quote__tag {
  margin-left: auto;
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.15em;
  color: rgba(246, 241, 231, 0.3);
}

.keywords {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.keywords__head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 12px;
  margin-bottom: 8px;
}

.keywords__over {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 740;
  letter-spacing: 0.18em;
  color: rgba(246, 241, 231, 0.44);
}

.keywords__hint {
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 450;
  letter-spacing: 0.06em;
  color: rgba(246, 241, 231, 0.34);
}

.keywords__grid {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.kw {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 9px 11px 8px;
  border-radius: 12px;
  border: 1px solid rgba(246, 241, 231, 0.11);
  background:
    radial-gradient(80% 100% at 100% 0%, color-mix(in srgb, var(--c) 15%, transparent), transparent 62%),
    rgba(255, 255, 255, 0.035);
}

.kw::before {
  content: '';
  position: absolute;
  left: 11px;
  top: 0;
  width: 22px;
  height: 2px;
  border-radius: 0 0 2px 2px;
  background: var(--c);
  opacity: 0.9;
}

.kw__no {
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 760;
  letter-spacing: 0.16em;
  color: var(--c);
}

.kw h3 {
  margin: 6px 0 0;
  font-family: var(--lc-serif);
  font-size: 15.5px;
  font-weight: 580;
  line-height: 1.25;
  letter-spacing: 0.015em;
  color: #faf5eb;
  white-space: nowrap;
}

.kw p {
  margin: auto 0 0;
  font-family: var(--lc-sans);
  font-size: 9.2px;
  font-weight: 430;
  line-height: 1.45;
  letter-spacing: 0.03em;
  color: rgba(246, 241, 231, 0.52);
  white-space: nowrap;
}

.reflect {
  box-sizing: border-box;
  padding: 10px 13px 10px;
  border-radius: 15px;
  color: #12251e;
  background:
    radial-gradient(70% 120% at 100% 0%, rgba(255, 178, 36, 0.26), transparent 60%),
    #f4efe5;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.16);
}

.reflect__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.reflect__over {
  font-family: var(--lc-latin);
  font-size: 7.5px;
  font-weight: 760;
  letter-spacing: 0.17em;
  color: var(--lc-amber-text);
}

.reflect__badge {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(18, 37, 30, 0.86);
  color: #f6f1e7;
  font-family: var(--lc-sans);
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.08em;
  line-height: 1.4;
}

.reflect__q {
  margin: 7px 0 0;
  font-family: var(--lc-serif);
  font-size: 15.5px;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: 0.01em;
  color: #12251e;
}

.reflect__sub {
  margin: 5px 0 0;
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 450;
  line-height: 1.5;
  color: rgba(18, 37, 30, 0.56);
}

.exit {
  box-sizing: border-box;
  padding: 10px 13px 10px;
  border-radius: 15px;
  border: 1px solid rgba(255, 178, 36, 0.3);
  background:
    radial-gradient(75% 120% at 100% 0%, rgba(255, 178, 36, 0.10), transparent 62%),
    rgba(255, 178, 36, 0.055);
}

.exit__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.exit__tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--lc-coral);
  color: #12251e;
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 720;
  letter-spacing: 0.05em;
  line-height: 1.4;
}

.exit__tag i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #12251e;
  animation: lc-pulse 2.2s ease-in-out infinite;
}

.exit__meta {
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: rgba(255, 198, 90, 0.58);
}

.exit__q {
  margin: 7px 0 0;
  font-family: var(--lc-serif);
  font-size: 15.5px;
  font-weight: 580;
  line-height: 1.4;
  letter-spacing: 0.01em;
  color: #faf5eb;
}

.exit__hint {
  margin: 5px 0 0;
  font-family: var(--lc-sans);
  font-size: 9.2px;
  font-weight: 440;
  line-height: 1.5;
  color: rgba(246, 241, 231, 0.52);
}
</style>
