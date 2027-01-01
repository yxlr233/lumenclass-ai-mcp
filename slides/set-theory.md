---
theme: default
title: 集合论入门
titleTemplate: '%s · LumenClass'
colorSchema: light
aspectRatio: 16/9
canvasWidth: 980
routerMode: history
transition: fade
favicon: false
htmlAttrs:
  lang: zh-CN
download: false
drawings:
  enabled: false
fonts:
  provider: none
  sans: 'Noto Sans SC Variable'
  serif: 'Noto Serif SC Variable'
  mono: 'Manrope Variable'
---

<PageFrame :page="1" section="开场 · 欢迎" tone="dark" main-class="lc-cover-grid" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 集合论入门

<div class="lc-kicker"><em>数学通识课</em> · 第 01 讲</div>

<p class="lc-cover-sub">从「属于」出发，学会用集合表达数学</p>

<p class="lc-cover-desc">不背定义，用 40 分钟搭起一套数学语言：元素怎样装进集合，集合怎样运算，又怎样用一一对应比较无穷的大小。</p>

<div class="lc-cover-meta">
  <div class="lc-cover-route">
    <span class="lc-cover-route__label">今天的主线</span>
    <span class="lc-cover-route__steps"><b>元素</b><i>→</i><b>关系</b><i>→</i><b>运算</b><i>→</i><b>结构</b></span>
  </div>
  <div class="lc-cover-tags"><span>40 分钟</span><span>10 页地图</span><span>零基础友好</span></div>
</div>

<SetVisual kind="cover" class="lc-cover-art" />

<Notes>欢迎来到集合论入门！今天我们只做一件事：把数学里最常用的“把对象放到一起”说清楚。你会学到属于、子集、集合运算，以及怎么比较两个无穷集合的大小。遇到任何符号，先别急着背，先问它描述的是“元素与集合”还是“集合与集合”。</Notes>

</PageFrame>

---

<PageFrame :page="2" section="导览 · 数学的语言" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 为什么数学需要集合？

<p class="lc-lead">方程的解、平面上的点、所有的自然数……数学一直在研究“一批对象”。集合，就是把这批对象说清楚的共同语言。</p>

<div class="st-why">
  <div class="st-why__card st-why__card--dark">
    <span class="st-why__tag">BEFORE / 没有统一语言</span>
    <h3>“一群东西”很难<br />精确讨论</h3>
    <p>说“很多数”并不够：<b>哪些在里面？</b>两个“很多”能不能比较？没有共同的对象，关系与运算就无从谈起。</p>
    <div class="st-example-row"><span>x² = 4 的解</span><span>平面上的点</span><span>偶数的全体</span></div>
  </div>
  <div class="st-why__card">
    <span class="st-why__tag">AFTER / 有了集合</span>
    <h3>先把对象收进来，<br />再谈关系</h3>
    <p>一个集合只由“<b>哪些元素属于它</b>”决定。成员确定之后，我们才能定义包含、运算、函数，进而讨论无穷的大小。</p>
    <div class="st-example-row"><span>2 ∈ {1, 2, 3}</span><span>{1, 2} ⊆ {1, 2, 3}</span><span>∅ ⊆ A</span></div>
  </div>
</div>

<div class="st-principle">
  <span class="st-principle__badge">外延原则</span>
  <p><b>A = B　⇔　A 与 B 有完全相同的元素。</b>　只问“在不在里面”，不问写了几个、按什么顺序写。</p>
</div>

<Notes>数学研究方程的解、平面上的点、所有自然数，这些对象都需要一个容器，集合就是这个容器。一个集合可以只用“哪些东西在里面”来确定，顺序和重复都不算数，这就是外延原则。把“是否属于”变成没有歧义的问题，后面的数学才能严谨地讨论。</Notes>

</PageFrame>

---

<PageFrame :page="3" section="01 · 属于关系" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 集合、元素与属于

<p class="lc-lead">先分清两个层级：<strong>属于 ∈</strong> 连接“元素与集合”，<strong>包含 ⊆</strong> 连接“集合与集合”。</p>

<div class="st-notation">
  <div class="st-notation__card st-notation__card--dark">
    <div class="st-notation__formula">a ∈ A</div>
    <h4>属于 · 元素 → 集合</h4>
    <p>a 是集合 A 的一个元素；不属于写作 a ∉ A。</p>
    <code>2 ∈ {1, 2, 3}　·　4 ∉ {1, 2, 3}</code>
  </div>
  <div class="st-notation__card">
    <div class="st-notation__formula">A = { ... }</div>
    <h4>列举法 / 描述法</h4>
    <p>把元素直接列出来，或写出所有元素满足的条件。</p>
    <code>{x ∈ ℕ | x 是偶数}</code>
  </div>
  <div class="st-notation__card">
    <div class="st-notation__formula">∅</div>
    <h4>空集 · 一个合法的集合</h4>
    <p>不含任何元素，不代表“没有这个东西”。它是最基本的集合之一。</p>
    <code>∅ = { }　·　∅ ≠ 0</code>
  </div>
</div>

<div class="st-equality">
  <b>{1, 2} = {2, 1} = {1, 1, 2}</b>
  <span>集合只关心成员：重复不算数，顺序不重要。</span>
  <em>可延展地看：{1,2,3} 是同一个集合的不同写法</em>
</div>

<Notes>集合里放什么，用属于关系来说：2∈{1,2,3}，而 4∉{1,2,3}。表示方法有两种最常用：列举法直接把元素写出来，描述法写“所有满足某条件的元素”。要特别记住，空集不含任何元素，但它本身是一个合法的集合。</Notes>

</PageFrame>

---

<PageFrame :page="4" section="01 · 包含与子集" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 子集与幂集

<p class="lc-lead">如果 A 里的每个元素都在 B 里，就写 A ⊆ B；把所有子集装进一个大集合，就得到幂集 P(A)。</p>

<div class="st-poll-line"><PollBadge question="集合 A={1,2}，它的幂集 P(A) 有几个元素？" /></div>

<SetVisual kind="power" />

<Notes>子集回答的是“A 能不能整个装进 B”：只要 A 的每个元素都属于 B，就写 A⊆B。把所有子集收集起来，就得到幂集 P(A)。一个含 n 个元素的集合，每个元素都有“选”或“不选”两种可能，所以一共是 2ⁿ 个子集。注意空集和集合本身也都算子集，别漏掉。</Notes>

</PageFrame>

---

<PageFrame :page="5" section="02 · 组合集合" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 集合的四种运算

<p class="lc-lead">把“或、且、不在”变成图形：先画一个全集框，再画集合圆，最后涂上目标区域。</p>

<SetVisual kind="venn" />

<Notes>四个运算其实对应四个日常动作：并集是“两边都收进来”，交集是“两边都同意”，差集是“我要但你不要”，补集是“全集里剩下的”。做补集时一定先说清全集是什么，否则“剩下”没有意义。画韦恩图时先画全集，再画圆，最后涂上目标区域。</Notes>

</PageFrame>

---

<PageFrame :page="6" section="02 · 对偶" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 德摩根定律

<p class="lc-lead">否定一个“或者”，会得到“并且”；否定一个“并且”，会得到“或者”。补集让并集与交集互换。</p>

<div class="st-poll-line"><PollBadge question="设全集 U={1,2,3,4}，A={1,2}，A 在 U 中的补集是？" /></div>

<SetVisual kind="demorgan" />

<Notes>德摩根定律说的是：否定一个“或者”，等于分别否定再用“并且”连起来。记法上就是补集把并集和交集互换。为什么成立？任取一个元素 x，分别在等式两边检验它是否属于，逻辑上完全等价；画韦恩图也能看到两边涂的是同一块区域。</Notes>

</PageFrame>

---

<PageFrame :page="7" section="03 · 有序对" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 关系与函数：从集合到结构

<p class="lc-lead">把 A 和 B 的元素配成有序对，就得到笛卡尔积 A×B；关系是 A×B 的子集，函数则要求“每个输入恰好一个输出”。</p>

<SetVisual kind="relations" />

<Notes>有了有序对，就能谈顺序：笛卡尔积 A×B 把两边的元素配对。关系不是神秘的规则，它只是 A×B 的某个子集，选中的那些有序对就是“有关系”的。如果对于每个输入都恰好选中一个输出，这个关系就升级成函数；注意“每个输入有且只有一个输出”，多了少了都不行。</Notes>

</PageFrame>

---

<PageFrame :page="8" section="03 · 基数" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 无穷也有大小

<p class="lc-lead">比较两个集合的大小，不是看“数不数得完”，而是看能不能把元素<strong>一一配对</strong>——也就是建立双射。</p>

<SetVisual kind="infinity" />

<Notes>比较无穷集合，不能再说“数不完”，要说能不能一一配对。n 对应 2n，把每个自然数和它的两倍配对，说明自然数和偶数一样多——这就是可数无穷。康托用对角线法证明：无论怎么列出实数，总能构造一个不在表里的实数，所以实数的无穷比自然数的无穷更大。</Notes>

</PageFrame>

---

<PageFrame :page="9" section="04 · 易错点" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 三个最容易混淆的地方

<p class="lc-lead">集合论的难点常常不在计算，而在层级：先问“谁是谁的元素，谁是谁的子集”。</p>

<div class="st-myths">
  <div class="st-myth">
    <div class="st-myth__wrong"><i>✕</i><span>“空集什么都没有，所以不是任何集合的子集。”</span></div>
    <div class="st-myth__arrow" />
    <div class="st-myth__right"><i>✓</i><span><b>错。</b>“∅ 的每个元素都在 A 里”自动成立，因此 ∅ 是任何集合的子集。</span></div>
    <div class="st-myth__symbol">∅ ⊆ A　（对任意集合 A）</div>
  </div>
  <div class="st-myth">
    <div class="st-myth__wrong"><i>✕</i><span>“1 和 {1} 是一回事，都是数字 1。”</span></div>
    <div class="st-myth__arrow" />
    <div class="st-myth__right"><i>✓</i><span><b>错。</b>1 是元素，{1} 是只含一个元素的集合；层级不同。</span></div>
    <div class="st-myth__symbol">1 ∈ {1}，但 1 ≠ {1}</div>
  </div>
  <div class="st-myth">
    <div class="st-myth__wrong"><i>✕</i><span>“集合里的元素可以重复，顺序也重要。”</span></div>
    <div class="st-myth__arrow" />
    <div class="st-myth__right"><i>✓</i><span><b>错。</b>集合只关心“有没有”：重复写了等于没写，换顺序还是同一个集合。</span></div>
    <div class="st-myth__symbol">{1, 1, 2} = {1, 2} = {2, 1}</div>
  </div>
</div>

<div class="st-principle">
  <span class="st-principle__badge">层级检查</span>
  <p>看一个式子，先问：两边是<b>元素</b>，还是<b>集合</b>？同层才能谈相等，跨层通常用 ∈；讨论包含时两边都必须是集合。</p>
</div>

<Notes>第一，空集没有元素，所以“它的所有元素都在 A 里”自动成立，空集是任何集合的子集。第二，1 是元素，{1} 是含一个元素的集合，两者层级不同。第三，集合只关心“有没有”，不关心“写了几个、按什么顺序写”，所以重复和调换顺序都不改变集合。</Notes>

</PageFrame>

---

<PageFrame :page="10" section="04 · 收束" brand-label="数学通识课" course-title="集合论入门" course-subtitle="从「属于」出发，学会用集合表达数学">

# 带走一张集合地图

<p class="lc-lead">今天不是背了十个定义，而是学会沿着四条线读数学：对象、关系、运算、结构。</p>

<div class="st-poll-line"><PollBadge question="学完这节课，哪个概念最需要再练？" /></div>

<div class="st-roadmap">
  <div class="st-roadmap__step">
    <em>01 / 对象</em>
    <h3>属于</h3>
    <p>元素与集合的层级：a ∈ A。空集是一个集合，不是“什么都没有”的数字。</p>
    <code>a ∈ A　·　∅ ⊆ A</code>
  </div>
  <div class="st-roadmap__step">
    <em>02 / 关系</em>
    <h3>包含</h3>
    <p>集合与集合的层级：每个元素都在里面。所有子集组成幂集，共 2ⁿ 个。</p>
    <code>A ⊆ B　·　|P(A)| = 2ⁿ</code>
  </div>
  <div class="st-roadmap__step">
    <em>03 / 运算</em>
    <h3>组合</h3>
    <p>并、交、差、补；补集先确定全集。德摩根把并集与交集互换。</p>
    <code>(A ∪ B)ᶜ = Aᶜ ∩ Bᶜ</code>
  </div>
  <div class="st-roadmap__step">
    <em>04 / 结构</em>
    <h3>函数与无穷</h3>
    <p>笛卡尔积、关系、函数；比较无穷用双射。自然数与偶数一样多。</p>
    <code>n ↔ 2n　·　|ℝ| &gt; |ℕ|</code>
  </div>
</div>

<div class="st-think">
  <strong>课后想一想</strong>
  <span>自然数和偶数，到底哪个更多？</span>
  <em>提示：试着为它们建立一一对应</em>
</div>

<Notes>最后把今天的内容收成一张地图：属于连接元素与集合，包含连接集合与集合，运算在集合上做组合，函数与双射把集合连成结构。看符号时先问一句“它在比较哪一层”，很多错误就会自动消失。课后想一想：自然数和偶数，到底哪个更多？</Notes>

</PageFrame>
