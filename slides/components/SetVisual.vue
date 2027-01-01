<script setup lang="ts">
defineProps<{
  kind: 'cover' | 'power' | 'venn' | 'demorgan' | 'relations' | 'infinity'
}>()
</script>

<template>
  <!-- Cover: a set absorbing symbols and relations -->
  <div v-if="kind === 'cover'" class="sv-cover">
    <div class="sv-cover__stage">
      <div class="sv-cover__orbit sv-cover__orbit--outer" />
      <div class="sv-cover__orbit sv-cover__orbit--inner" />
      <div class="sv-cover__core">
        <span class="sv-cover__label">A</span>
        <div class="sv-cover__elements"><b>1</b><b>2</b><b>3</b></div>
        <small>一个集合</small>
      </div>
      <span class="sv-sym sv-sym--in">∈</span>
      <span class="sv-sym sv-sym--sub">⊆</span>
      <span class="sv-sym sv-sym--cup">∪</span>
      <span class="sv-sym sv-sym--cap">∩</span>
      <span class="sv-sym sv-sym--pow">P(A)</span>
      <span class="sv-sym sv-sym--empty">∅</span>
      <div class="sv-cover__tag">从「属于」开始</div>
    </div>
  </div>

  <!-- Power set: definitions + all subsets of {1,2,3} -->
  <div v-else-if="kind === 'power'" class="sv-power">
    <div class="sv-power__left">
      <div class="sv-eqcard">
        <span class="sv-eyebrow">子集 · SUBSET</span>
        <div class="sv-eq">A ⊆ B</div>
        <p>对每个 <b>x ∈ A</b>，都有 <b>x ∈ B</b>。</p>
        <div class="sv-mini-rule"><i /> ∅ 是任何集合的子集</div>
      </div>
      <div class="sv-formula">
        <small>含 n 个元素的集合</small>
        <div><span>A = {1, 2, 3}</span><em>→</em><strong>2<sup>3</sup> = 8 个子集</strong></div>
      </div>
    </div>
    <div class="sv-power__right">
      <div class="sv-power__head"><span>幂集 P(A)</span><em>把子集全部收集起来</em></div>
      <div class="sv-power__grid">
        <span class="sv-subset is-empty">∅</span>
        <span class="sv-subset">{1}</span>
        <span class="sv-subset">{2}</span>
        <span class="sv-subset">{3}</span>
        <span class="sv-subset is-mid">{1, 2}</span>
        <span class="sv-subset is-mid">{1, 3}</span>
        <span class="sv-subset is-mid">{2, 3}</span>
        <span class="sv-subset is-full">{1, 2, 3}</span>
      </div>
      <div class="sv-power__foot"><i /> 每个元素：选，或不选 —— 两种可能</div>
    </div>
  </div>

  <!-- Four set operations -->
  <div v-else-if="kind === 'venn'" class="sv-venn">
    <div class="sv-venn__item">
      <div class="sv-venn__frame">
        <svg viewBox="0 0 200 126" role="img" aria-label="A 与 B 的并集">
          <rect x="2" y="2" width="196" height="122" rx="16" class="sv-v-universe" />
          <circle cx="78" cy="63" r="47" class="sv-v-fill sv-v-amber" />
          <circle cx="122" cy="63" r="47" class="sv-v-fill sv-v-amber" />
          <circle cx="78" cy="63" r="47" class="sv-v-ring" /><circle cx="122" cy="63" r="47" class="sv-v-ring" />
          <text x="41" y="56" class="sv-v-label">A</text><text x="145" y="56" class="sv-v-label">B</text>
        </svg>
      </div>
      <strong>A ∪ B</strong><span>并集 · 在 A <b>或</b> 在 B</span>
    </div>
    <div class="sv-venn__item">
      <div class="sv-venn__frame">
        <svg viewBox="0 0 200 126" role="img" aria-label="A 与 B 的交集">
          <rect x="2" y="2" width="196" height="122" rx="16" class="sv-v-universe" />
          <circle cx="78" cy="63" r="47" class="sv-v-soft" /><circle cx="122" cy="63" r="47" class="sv-v-soft" />
          <clipPath id="sv-clip-intersection"><circle cx="78" cy="63" r="47" /></clipPath>
          <circle cx="122" cy="63" r="47" class="sv-v-fill sv-v-mint" clip-path="url(#sv-clip-intersection)" />
          <circle cx="78" cy="63" r="47" class="sv-v-ring" /><circle cx="122" cy="63" r="47" class="sv-v-ring" />
          <text x="41" y="56" class="sv-v-label">A</text><text x="145" y="56" class="sv-v-label">B</text>
        </svg>
      </div>
      <strong>A ∩ B</strong><span>交集 · 同时在 A <b>且</b> B</span>
    </div>
    <div class="sv-venn__item">
      <div class="sv-venn__frame">
        <svg viewBox="0 0 200 126" role="img" aria-label="A 与 B 的差集">
          <rect x="2" y="2" width="196" height="122" rx="16" class="sv-v-universe" />
          <circle cx="78" cy="63" r="47" class="sv-v-fill sv-v-amber" />
          <circle cx="122" cy="63" r="47" class="sv-v-cover" /><circle cx="122" cy="63" r="47" class="sv-v-ring" />
          <circle cx="78" cy="63" r="47" class="sv-v-ring" />
          <text x="41" y="56" class="sv-v-label">A</text><text x="145" y="56" class="sv-v-label">B</text>
        </svg>
      </div>
      <strong>A \ B</strong><span>差集 · 在 A 但<b>不在</b> B</span>
    </div>
    <div class="sv-venn__item">
      <div class="sv-venn__frame">
        <svg viewBox="0 0 200 126" role="img" aria-label="A 在全集 U 中的补集">
          <rect x="2" y="2" width="196" height="122" rx="16" class="sv-v-fill sv-v-sky" />
          <circle cx="100" cy="63" r="38" class="sv-v-cover" />
          <circle cx="100" cy="63" r="38" class="sv-v-ring" />
          <text x="92" y="67" class="sv-v-label">A</text><text x="12" y="20" class="sv-v-label sv-v-label--u">U</text>
        </svg>
      </div>
      <strong>Aᶜ = U \ A</strong><span>补集 · 在 U 中但<b>不在</b> A</span>
    </div>
  </div>

  <!-- De Morgan laws -->
  <div v-else-if="kind === 'demorgan'" class="sv-demorgan">
    <div class="sv-law">
      <div class="sv-law__top"><span>把“或者”否定</span><em>01</em></div>
      <div class="sv-law__formula">(A ∪ B)<sup>c</sup> <i>=</i> A<sup>c</sup> ∩ B<sup>c</sup></div>
      <p>“A 或 B”都不成立　⇔　A 不成立 <b>并且</b> B 不成立</p>
    </div>
    <div class="sv-law sv-law--mint">
      <div class="sv-law__top"><span>把“并且”否定</span><em>02</em></div>
      <div class="sv-law__formula">(A ∩ B)<sup>c</sup> <i>=</i> A<sup>c</sup> ∪ B<sup>c</sup></div>
      <p>“A 且 B”不都成立　⇔　A 不成立 <b>或者</b> B 不成立</p>
    </div>
    <div class="sv-memory">
      <span class="sv-memory__tag">记忆</span>
      <span>求补集时，把每个集合取反，再把 <b>∪</b> 与 <b>∩</b> 互换。</span>
      <code>¬(P ∨ Q) ≡ ¬P ∧ ¬Q</code>
    </div>
  </div>

  <!-- Cartesian product, relation, function -->
  <div v-else-if="kind === 'relations'" class="sv-relations">
    <div class="sv-rel-card">
      <div class="sv-rel-card__head"><span>笛卡尔积</span><code>A × B</code></div>
      <p class="sv-rel-card__lead">A={1,2,3}，B={a,b}：把每个 a 与每个 b 配成有序对</p>
      <div class="sv-grid-pairs">
        <span class="sv-axis">A \ B</span><b>a</b><b>b</b>
        <strong>1</strong><span class="sv-pair">(1,a)</span><span class="sv-pair">(1,b)</span>
        <strong>2</strong><span class="sv-pair">(2,a)</span><span class="sv-pair">(2,b)</span>
        <strong>3</strong><span class="sv-pair">(3,a)</span><span class="sv-pair">(3,b)</span>
      </div>
      <div class="sv-rel-card__foot">A×B 一共有 <b>3 × 2 = 6</b> 个有序对</div>
    </div>
    <div class="sv-fn-card">
      <div class="sv-rel-card__head"><span>函数：一种特殊的关系</span><code>f: X → Y</code></div>
      <p class="sv-rel-card__lead">每个输入 <b>恰好</b> 对应一个输出</p>
      <div class="sv-fn-diagram">
        <div class="sv-fn-col">
          <b>1</b><b>2</b><b>3</b>
          <em>X</em>
        </div>
        <svg viewBox="0 0 170 132" aria-hidden="true">
          <path d="M-20 21 C55 21 105 21 190 21" /><path d="M-20 66 C55 66 105 22 190 21" />
          <path d="M-20 111 C55 111 105 67 190 66" />
          <circle cx="190" cy="21" r="3" /><circle cx="190" cy="21" r="3" /><circle cx="190" cy="66" r="3" />
        </svg>
        <div class="sv-fn-col">
          <b>a</b><b>b</b><b>c</b>
          <em>Y</em>
        </div>
      </div>
      <div class="sv-fn-note"><i /> 多了不行，少了也不行：1、2、3 都有且只有一个去处</div>
    </div>
  </div>

  <!-- Infinity and cardinality -->
  <div v-else class="sv-infinity">
    <div class="sv-inf-card">
      <span class="sv-inf-card__num">01</span>
      <strong>有限集</strong>
      <div class="sv-inf-count">|A| = 数的个数</div>
      <p>数一数，停下来就结束。例如 <b>{2,4,6,8}</b> 有 4 个元素。</p>
    </div>
    <div class="sv-inf-card sv-inf-card--mint">
      <span class="sv-inf-card__num">02</span>
      <strong>可数无穷 ℵ₀</strong>
      <div class="sv-inf-bijection">n <i>↔</i> 2n</div>
      <p>能排成一列，与自然数一一配对。所以 <b>偶数和自然数一样多</b>。</p>
    </div>
    <div class="sv-inf-card sv-inf-card--coral">
      <span class="sv-inf-card__num">03</span>
      <strong>不可数无穷</strong>
      <div class="sv-inf-count">|ℝ| &gt; |ℕ|</div>
      <p>假设列表写完了所有实数，Cantor 用对角线构造出一个不在表里的数。</p>
    </div>
    <div class="sv-inf-bottom"><span>比大小，不是数得完吗？</span><b>能不能建立双射</b><i>才是集合论的回答</i></div>
  </div>
</template>

<style scoped>
.sv-cover { position: relative; width: 100%; height: 100%; min-height: 0; display: grid; place-items: center; overflow: visible; }
.sv-cover__stage { position: relative; width: 330px; height: 380px; display: grid; place-items: center; }
.sv-cover__orbit { position: absolute; border-radius: 50%; border: 1px solid rgba(255, 178, 36, .26); }
.sv-cover__orbit--outer { top: 40px; left: 15px; width: 300px; height: 300px; }
.sv-cover__orbit--inner { top: 80px; left: 55px; width: 220px; height: 220px; border-style: dashed; animation: sv-spin 26s linear infinite; }
.sv-cover__core { position: relative; z-index: 2; width: 158px; height: 158px; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: radial-gradient(circle at 36% 28%, #ffe09d, #ffb224 52%, #e88918); color: #12251e; box-shadow: 0 0 0 12px rgba(255,178,36,.12), 0 28px 60px -18px rgba(0,0,0,.55); }
.sv-cover__label { position: absolute; top: 17px; left: 36px; font-family: var(--lc-serif); font-size: 26px; font-weight: 700; font-style: italic; }
.sv-cover__elements { display: flex; gap: 6px; margin-top: 10px; }
.sv-cover__elements b { width: 28px; height: 28px; border-radius: 50%; background: #12251e; color: #f4efe5; display: grid; place-items: center; font-family: var(--lc-serif); font-size: 14px; }
.sv-cover__core small { font-size: 9px; font-weight: 700; letter-spacing: .12em; opacity: .65; }
.sv-sym { position: absolute; z-index: 3; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: #17342b; border: 1px solid rgba(244,239,229,.16); color: #f4efe5; font-family: var(--lc-serif); font-size: 20px; font-style: italic; box-shadow: 0 10px 24px -10px #000; }
.sv-sym--in { top: 18px; right: 34px; color: #ffb224; transform: rotate(6deg); }
.sv-sym--sub { bottom: 74px; left: 12px; color: #2fb89b; transform: rotate(-7deg); }
.sv-sym--cup { bottom: 20px; left: 58px; color: #ff8a6f; }
.sv-sym--cap { top: 62px; right: 2px; color: #7db2ff; transform: rotate(5deg); }
.sv-sym--pow { top: 156px; right: 4px; width: 54px; border-radius: 14px; font-size: 14px; color: #ffb224; }
.sv-sym--empty { top: 150px; left: 0; width: 36px; height: 36px; font-size: 17px; color: #f4efe5; }
.sv-cover__tag { position: absolute; bottom: -6px; left: 50%; transform: translateX(-50%); font-size: 9px; font-weight: 700; letter-spacing: .18em; color: rgba(246,241,231,.5); white-space: nowrap; }

.sv-power { display: grid; grid-template-columns: 1fr 1.22fr; gap: 18px; height: 100%; margin-top: 4px; }
.sv-power__left { display: flex; flex-direction: column; gap: 12px; }
.sv-eqcard { padding: 18px 20px; border-radius: 20px; background: var(--lc-ink); color: var(--lc-cream); box-shadow: 0 20px 40px -28px rgba(18,37,30,.5); }
.sv-eyebrow { font-size: 8.5px; font-weight: 750; letter-spacing: .16em; color: var(--lc-amber); }
.sv-eq { margin: 10px 0 5px; font-family: var(--lc-serif); font-size: 42px; font-weight: 550; line-height: 1.2; letter-spacing: -.02em; }
.sv-eqcard p { margin: 0; font-size: 12px; color: rgba(246,241,231,.7); line-height: 1.7; }
.sv-eqcard p b { color: var(--lc-cream); font-weight: 650; }
.sv-mini-rule { display: flex; align-items: center; gap: 7px; margin-top: 11px; padding-top: 10px; border-top: 1px solid rgba(246,241,231,.12); font-size: 10.5px; color: rgba(246,241,231,.62); }
.sv-mini-rule i { width: 6px; height: 6px; border-radius: 50%; background: var(--lc-mint); }
.sv-formula { padding: 14px 17px; border-radius: 17px; background: #fff7e8; border: 1px solid rgba(164,95,0,.15); }
.sv-formula small { font-size: 9px; font-weight: 650; color: var(--lc-fg-faint); letter-spacing: .06em; }
.sv-formula div { display: flex; align-items: center; gap: 9px; margin-top: 4px; flex-wrap: wrap; }
.sv-formula span { font-family: var(--lc-latin); font-size: 12px; color: var(--lc-fg-soft); }
.sv-formula em { font-style: normal; color: var(--lc-coral); }
.sv-formula strong { font-family: var(--lc-serif); font-size: 21px; font-weight: 620; color: var(--lc-ink); }
.sv-formula sup { font-size: 11px; color: var(--lc-coral-text); }
.sv-power__right { padding: 16px 17px; border-radius: 20px; background: rgba(255,252,246,.8); border: 1px solid var(--lc-rule-soft); display: flex; flex-direction: column; }
.sv-power__head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 11px; }
.sv-power__head span { font-family: var(--lc-serif); font-size: 19px; font-weight: 620; color: var(--lc-ink); }
.sv-power__head em { font-style: normal; font-size: 9.5px; color: var(--lc-fg-faint); }
.sv-power__grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; align-content: center; flex: 1; }
.sv-subset { display: grid; place-items: center; min-height: 37px; padding: 0 4px; border-radius: 11px; background: #f4efe5; border: 1px solid rgba(18,37,30,.09); font-family: var(--lc-latin); font-size: 10.5px; font-weight: 650; color: var(--lc-ink); }
.sv-subset.is-empty { color: var(--lc-coral-text); border-color: rgba(255,107,74,.2); background: #fff0ea; }
.sv-subset.is-mid { background: #e9f5f1; border-color: rgba(47,184,155,.18); color: #0e6b5b; }
.sv-subset.is-full { background: var(--lc-ink); border-color: var(--lc-ink); color: var(--lc-cream); }
.sv-power__foot { display: flex; align-items: center; gap: 7px; margin-top: 10px; font-size: 9.5px; color: var(--lc-fg-faint); }
.sv-power__foot i, .sv-fn-note i { width: 5px; height: 5px; flex: none; border-radius: 50%; background: var(--lc-coral); }

.sv-venn { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 8px; flex: 1; align-items: center; }
.sv-venn__item { min-width: 0; }
.sv-venn__frame { padding: 7px 7px 3px; border-radius: 17px; background: rgba(255,252,246,.78); border: 1px solid var(--lc-rule-soft); }
.sv-venn svg { display: block; width: 100%; height: auto; overflow: visible; }
.sv-v-universe { fill: #f7f1e6; stroke: rgba(18,37,30,.12); stroke-width: 1; }
.sv-v-fill { fill-opacity: .68; }
.sv-v-amber { fill: #ffb224; } .sv-v-mint { fill: #2fb89b; } .sv-v-sky { fill: #7db2ff; }
.sv-v-soft { fill: rgba(18,37,30,.045); }
.sv-v-cover { fill: #fbf8f1; }
.sv-v-ring { fill: none; stroke: rgba(18,37,30,.34); stroke-width: 1.5; }
.sv-v-label { font-family: var(--lc-serif); font-size: 14px; font-style: italic; fill: #12251e; font-weight: 600; }
.sv-v-label--u { font-size: 10px; fill: var(--lc-fg-faint); font-family: var(--lc-latin); font-style: normal; }
.sv-venn__item strong { display: block; margin-top: 10px; font-family: var(--lc-serif); font-size: 17px; font-weight: 620; color: var(--lc-ink); line-height: 1.25; }
.sv-venn__item > span { display: block; margin-top: 3px; font-size: 9.5px; line-height: 1.5; color: var(--lc-fg-faint); }
.sv-venn__item > span b { color: var(--lc-coral-text); font-weight: 680; }

.sv-demorgan { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 8px; }
.sv-law { padding: 15px 18px 14px; border-radius: 19px; background: var(--lc-ink); color: var(--lc-cream); box-shadow: 0 20px 40px -30px rgba(18,37,30,.6); }
.sv-law--mint { background: #e4f5ef; color: var(--lc-ink); border: 1px solid rgba(47,184,155,.2); box-shadow: none; }
.sv-law__top { display: flex; align-items: center; justify-content: space-between; font-size: 10px; font-weight: 650; letter-spacing: .04em; color: rgba(246,241,231,.55); }
.sv-law--mint .sv-law__top { color: var(--lc-fg-faint); }
.sv-law__top em { font-family: var(--lc-serif); font-size: 16px; font-style: normal; color: var(--lc-amber); }
.sv-law--mint .sv-law__top em { color: #0e7c69; }
.sv-law__formula { margin: 7px 0 8px; font-family: var(--lc-serif); font-size: 27px; font-weight: 550; line-height: 1.3; letter-spacing: -.02em; white-space: nowrap; }
.sv-law__formula i { font-style: normal; color: var(--lc-amber); padding: 0 3px; }
.sv-law--mint .sv-law__formula i { color: var(--lc-coral-text); }
.sv-law__formula sup { font-family: var(--lc-latin); font-size: 12px; font-weight: 700; padding-left: 1px; }
.sv-law p { margin: 0; font-size: 10px; line-height: 1.6; color: rgba(246,241,231,.6); }
.sv-law--mint p { color: var(--lc-fg-soft); }
.sv-law p b { color: var(--lc-amber); font-weight: 650; }
.sv-law--mint p b { color: #0e7c69; }
.sv-memory { grid-column: 1 / -1; display: flex; align-items: center; gap: 9px; padding: 9px 13px; border-radius: 13px; background: #fff7e8; border: 1px solid rgba(164,95,0,.12); font-size: 10.5px; color: var(--lc-fg-soft); }
.sv-memory__tag { padding: 3px 8px; border-radius: 999px; background: var(--lc-ink); color: var(--lc-amber); font-size: 8.5px; font-weight: 700; letter-spacing: .08em; flex: none; }
.sv-memory b { color: var(--lc-coral-text); }
.sv-memory code { margin-left: auto; font-family: var(--lc-latin); font-size: 10px; color: var(--lc-fg-faint); white-space: nowrap; }

.sv-relations { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 8px; }
.sv-rel-card, .sv-fn-card { padding: 15px 17px; border-radius: 19px; background: rgba(255,252,246,.82); border: 1px solid var(--lc-rule-soft); }
.sv-rel-card__head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.sv-rel-card__head span { font-family: var(--lc-serif); font-size: 17px; font-weight: 620; color: var(--lc-ink); }
.sv-rel-card__head code { font-family: var(--lc-latin); font-size: 11px; font-weight: 650; color: var(--lc-coral-text); background: #fff0ea; padding: 3px 7px; border-radius: 7px; }
.sv-rel-card__lead { margin: 5px 0 10px; font-size: 9.5px; line-height: 1.55; color: var(--lc-fg-faint); }
.sv-rel-card__lead b { color: var(--lc-ink); }
.sv-grid-pairs { display: grid; grid-template-columns: 42px 1fr 1fr; gap: 5px 6px; text-align: center; align-items: center; }
.sv-axis { font-family: var(--lc-latin); font-size: 8px; color: var(--lc-fg-faint); }
.sv-grid-pairs > b { font-family: var(--lc-latin); font-size: 9px; padding: 4px 0; color: var(--lc-fg-soft); background: #f4efe5; border-radius: 6px; }
.sv-grid-pairs > strong { font-family: var(--lc-latin); font-size: 10px; color: var(--lc-ink); }
.sv-pair { padding: 5px 0; border-radius: 7px; background: #e9f5f1; color: #0e6b5b; font-family: var(--lc-latin); font-size: 9.5px; font-weight: 650; }
.sv-rel-card__foot { margin-top: 9px; font-size: 9px; color: var(--lc-fg-faint); }
.sv-rel-card__foot b { color: var(--lc-coral-text); }
.sv-fn-diagram { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 2px 0 6px; }
.sv-fn-col { position: relative; display: flex; flex-direction: column; gap: 9px; padding: 0 10px; }
.sv-fn-col:last-child { padding-right: 16px; }
.sv-fn-col b { width: 25px; height: 25px; border-radius: 50%; display: grid; place-items: center; background: #fff7e8; border: 1px solid rgba(164,95,0,.25); font-family: var(--lc-serif); font-size: 11px; color: var(--lc-ink); }
.sv-fn-col:last-child b { background: #e4f5ef; border-color: rgba(47,184,155,.25); color: #0e6b5b; }
.sv-fn-col em { position: absolute; right: -5px; bottom: -10px; font-family: var(--lc-serif); font-size: 11px; font-style: italic; color: var(--lc-fg-faint); }
.sv-fn-col:last-child em { right: -8px; }
.sv-fn-diagram svg { width: 128px; height: auto; overflow: visible; }
.sv-fn-diagram path { fill: none; stroke: rgba(255,107,74,.58); stroke-width: 1.4; }
.sv-fn-diagram circle { fill: var(--lc-coral); }
.sv-fn-note { display: flex; align-items: center; gap: 6px; font-size: 9px; line-height: 1.5; color: var(--lc-fg-faint); }

.sv-infinity { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 8px; }
.sv-inf-card { position: relative; padding: 14px 15px 13px; border-radius: 18px; background: rgba(255,252,246,.82); border: 1px solid var(--lc-rule-soft); min-height: 189px; }
.sv-inf-card--mint { background: #e9f5f1; border-color: rgba(47,184,155,.2); }
.sv-inf-card--coral { background: #fff0ea; border-color: rgba(255,107,74,.2); }
.sv-inf-card__num { font-family: var(--lc-serif); font-size: 13px; color: var(--lc-fg-faint); }
.sv-inf-card strong { display: block; margin-top: 2px; font-family: var(--lc-serif); font-size: 20px; font-weight: 620; color: var(--lc-ink); }
.sv-inf-count, .sv-inf-bijection { margin-top: 12px; padding: 8px 10px; border-radius: 10px; background: rgba(18,37,30,.055); font-family: var(--lc-latin); font-size: 11px; font-weight: 650; color: var(--lc-ink); text-align: center; }
.sv-inf-bijection { font-family: var(--lc-serif); font-size: 20px; letter-spacing: .02em; }
.sv-inf-bijection i { font-style: normal; color: var(--lc-coral-text); padding: 0 5px; }
.sv-inf-card p { margin: 9px 0 0; font-size: 9.5px; line-height: 1.65; color: var(--lc-fg-soft); }
.sv-inf-card p b { color: var(--lc-ink); font-weight: 650; }
.sv-inf-bottom { grid-column: 1 / -1; display: flex; align-items: center; gap: 9px; padding: 9px 13px; border-radius: 12px; background: var(--lc-ink); color: rgba(246,241,231,.55); font-size: 10px; }
.sv-inf-bottom b { color: var(--lc-amber); font-weight: 650; }
.sv-inf-bottom i { margin-left: auto; font-style: normal; color: rgba(246,241,231,.42); }
@keyframes sv-spin { to { transform: rotate(360deg); } }
</style>
