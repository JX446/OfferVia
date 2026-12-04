export interface BaguQuestion {
  id: number
  category: string
  question: string
  answer: string
  keyPoints: string[]
  hint?: string
  difficulty: 'junior' | 'mid' | 'senior'
}

export const baguQuestions: BaguQuestion[] = [
  {
    id: 1,
    category: 'Transformer',
    question: '详细解释 Transformer 中 Scaled Dot-Product Attention 的计算过程及为何要缩放',
    difficulty: 'mid',
    hint: '把注意力拆成打分、归一化和加权求和三步。试想如果点积的幅度随维度变大，归一化后会发生什么。',
    keyPoints: ['Q K V 矩阵', 'softmax', '缩放因子 √d_k', '数值稳定性'],
    answer: `Scaled Dot-Product Attention 是 Transformer 的核心组件。

**计算公式：**
\`\`\`
Attention(Q, K, V) = softmax(QK^T / √d_k) · V
\`\`\`

**步骤详解：**
1. **线性投影**：输入经过三个可学习矩阵 W_Q, W_K, W_V 分别投影为 Q（Query）、K（Key）、V（Value）
2. **相似度计算**：Q 与 K 做点积，得到 n×n 的注意力分数矩阵（n 为序列长度）
3. **缩放**：除以 √d_k（d_k 是 key 的维度），防止点积值过大
4. **Mask（可选）**：Decoder 中对未来位置做 -∞ 掩码
5. **Softmax 归一化**：每行归一化为概率分布
6. **加权求和**：用概率权重对 V 加权，得到输出

**为什么要缩放 √d_k ？**
当 d_k 较大时，Q·K 的点积方差为 d_k（假设 Q、K 各维度独立且方差为 1），数值偏大。经过 softmax 后梯度极小（饱和区），导致梯度消失。除以 √d_k 将方差归一到 1，softmax 在合理范围内工作。`,
  },
  {
    id: 2,
    category: 'Transformer',
    question: 'Multi-Head Attention 相比 Single-Head Attention 有什么优势？',
    difficulty: 'mid',
    hint: '想想同一个词能同时与句子里的哪些信息建立关系。多个注意力头分别处理什么，最后又如何合在一起？',
    keyPoints: ['多子空间', '并行计算', '不同粒度关注', '拼接投影'],
    answer: `Multi-Head Attention 将注意力计算拆分为 h 个"头"，每个头独立在低维子空间中执行注意力。

**计算过程：**
\`\`\`
head_i = Attention(QW_i^Q, KW_i^K, VW_i^V)
MultiHead(Q,K,V) = Concat(head_1,...,head_h) · W^O
\`\`\`

**优势分析：**

1. **捕获多粒度依赖**：不同头可以专注于不同类型的语义关系（如句法关系、指代关系、语义相似性），单头只能学一种混合表示

2. **子空间独立性**：每个头在维度 d_k = d_model/h 的子空间中学习，参数量与单头相当但表达能力更强

3. **并行高效**：h 个头并行计算，实际计算开销与单头相近

4. **正则化效果**：多头的集成特性相当于一种隐式集成学习，提升泛化能力

**典型参数（GPT-2 small）：**
- d_model=768，h=12，d_k=d_v=64
- 每头专注 64 维子空间，拼接后通过 W^O 还原到 768 维`,
  },
  {
    id: 3,
    category: '预训练与微调',
    question: '解释 LoRA（Low-Rank Adaptation）的原理，以及它相比全量微调的优缺点',
    difficulty: 'senior',
    hint: '先确定微调时哪部分权重保持固定。再画出两块低秩矩阵的形状，想想它们的乘积如何匹配原权重。',
    keyPoints: ['低秩分解', '可训练参数量', '冻结原始权重', 'r 超参数'],
    answer: `LoRA 基于假设：预训练模型权重的更新矩阵 ΔW 是低秩的。

**核心思想：**
对原始权重矩阵 W₀ ∈ ℝ^{d×k}，不直接更新 W₀，而是引入低秩分解：
\`\`\`
W = W₀ + ΔW = W₀ + BA
其中 B ∈ ℝ^{d×r}，A ∈ ℝ^{r×k}，r << min(d, k)
\`\`\`
训练时冻结 W₀，只训练 A 和 B（初始：A 随机高斯初始化，B 全零，保证初始 ΔW=0）。

**优势：**
- **参数量极少**：r=8 时仅需原参数量的约 0.1%
- **无推理延迟**：部署时可将 BA 合并进 W₀，推理速度不变
- **可插拔切换**：不同任务的 LoRA 权重可快速热插拔，不需要多份全量模型
- **显存友好**：只需存储和更新极少参数，可在消费级 GPU 上微调大模型

**局限性：**
- **表达能力有上限**：低秩假设并不总是成立，某些任务全量微调效果更好
- **r 的选取**：r 太小欠拟合，太大退化为全量微调，需要调参
- **层的选择**：通常只加在 attention 的 Q、V 矩阵，是否扩展到 FFN 需要实验

**实践：** QLoRA 进一步用 4-bit NF4 量化冻结权重，在 48GB GPU 上可微调 65B 参数模型。`,
  },
  {
    id: 4,
    category: '预训练与微调',
    question: '什么是 RLHF？简述从 SFT 到 RM 训练再到 PPO 的完整流程',
    difficulty: 'senior',
    hint: '按训练先后画一条流程线。每一步分别用什么数据，又给下一步提供了什么？',
    keyPoints: ['SFT', 'Reward Model', 'PPO', 'KL 散度约束'],
    answer: `RLHF（Reinforcement Learning from Human Feedback）是将人类偏好注入 LLM 的核心方法，ChatGPT/InstructGPT 均采用此方案。

**三阶段流程：**

**阶段一：SFT（监督微调）**
- 使用人工标注的高质量 (prompt, response) 对进行标准监督学习
- 目标：让模型学会遵循指令的基本格式，作为后续训练的起点

**阶段二：训练奖励模型（RM）**
- 对同一 prompt，让 SFT 模型生成多个回答
- 人工对这些回答做**偏好排序**（不打绝对分，只比较好坏）
- 用 Bradley-Terry 模型训练 RM，使其对更好的回答预测更高分
- RM 相当于一个可微的"人类判断代理"

**阶段三：PPO 强化学习**
- 以 SFT 模型初始化 Actor（策略网络）
- 对每条 prompt，Actor 生成回答，RM 给出奖励 r
- 加入 KL 散度惩罚：防止 Actor 偏离 SFT 模型太远（避免"reward hacking"）
\`\`\`
目标 = r(prompt, response) - β · KL[π_RL || π_SFT]
\`\`\`
- 用 PPO 算法更新 Actor，同时冻结 RM

**现代替代：** DPO（Direct Preference Optimization）绕过 RM 训练，直接用偏好数据优化策略，更简洁稳定。`,
  },
  {
    id: 5,
    category: 'RAG',
    question: '解释 RAG（检索增强生成）的工作原理，以及它解决了 LLM 的哪些核心问题',
    difficulty: 'mid',
    hint: '把问题拆成检索和生成两步。想想当检索结果不相关或知识过时，回答会怎样受影响。',
    keyPoints: ['向量检索', '知识幻觉', '时效性', 'chunk 策略'],
    answer: `RAG（Retrieval-Augmented Generation）将外部知识库与 LLM 生成能力结合。

**工作流程：**
1. **离线索引**：将文档切分（chunking）→ Embedding 模型编码为向量 → 存入向量数据库（Faiss/Weaviate/Pinecone）
2. **在线检索**：用户 query → Embedding 编码 → 向量相似度检索（cosine/ANN）→ 取 Top-K 文档块
3. **增强生成**：将检索到的上下文拼接进 prompt → LLM 基于上下文生成答案

**解决的核心问题：**

| 问题 | LLM 单独使用 | RAG 解法 |
|------|------------|---------|
| 知识幻觉 | 编造不存在的事实 | 答案有文档来源可引用 |
| 知识时效 | 训练截止日期后的信息不知 | 实时更新知识库即可 |
| 私有知识 | 无法访问企业内部数据 | 将私有文档入库 |
| 可解释性 | 黑盒输出 | 可追踪答案来源 |

**关键优化点：**
- **Chunk 策略**：固定大小 vs 语义分割，重叠窗口防止信息截断
- **Rerank**：用交叉编码器对初步检索结果重排序，提升精度
- **HyDE**：用 LLM 先生成假设答案再检索，提升语义匹配质量
- **多路检索**：关键词检索（BM25）+ 向量检索混合，兼顾精确匹配和语义相似`,
  },
  {
    id: 6,
    category: 'Prompt Engineering',
    question: '列举并解释常用的 Prompt Engineering 技巧，以及它们的适用场景',
    difficulty: 'junior',
    hint: '用同一个任务比较有无示例、角色或推理要求的提示词，想想它们分别改变了模型的哪些输入信息。',
    keyPoints: ['CoT', 'Few-shot', 'Role prompting', 'Self-consistency'],
    answer: `Prompt Engineering 是在不修改模型权重的前提下，通过设计 prompt 引导 LLM 输出更好结果的方法。

**核心技巧：**

**1. Few-shot Prompting**
在 prompt 中提供 2-5 个示例，让模型学习输入输出格式。
适用：格式化输出、分类任务、风格迁移
注意：示例质量比数量更重要；示例顺序会影响结果（位置偏置）

**2. Chain-of-Thought (CoT)**
加入 "Let's think step by step" 或直接给出推理步骤示例，强制模型展示中间推理。
适用：数学推理、多步逻辑、复杂问答
原理：中间 token 的生成本身成为计算资源，增强了模型的"工作记忆"

**3. Role Prompting**
\`\`\`
You are an expert in distributed systems with 10 years of experience...
\`\`\`
适用：专业领域问答，需要特定语气风格时

**4. Self-consistency**
对同一问题采样多个 CoT 推理路径，对最终答案投票取多数。
适用：有明确正确答案的推理题（数学、逻辑）

**5. ReAct（Reason + Act）**
让模型交替输出推理（Thought）和行动（Action），配合工具调用。
适用：需要搜索/执行代码/调用 API 的 Agent 场景

**6. Structured Output**
要求 JSON/XML 格式输出，或使用 response_format 参数。
适用：下游程序需要解析 LLM 输出时

**通用原则：** 越具体越好；告诉模型"是什么"而非"不要什么"；复杂任务先分解。`,
  },
  {
    id: 7,
    category: '模型架构',
    question: '解释 KV Cache 的原理，它如何加速 LLM 推理，有哪些内存管理挑战？',
    difficulty: 'senior',
    hint: '用生成第三个 token 举例，列出前两个 token 已经计算过的量。哪些量可以复用，哪些量每一步都要重新算？',
    keyPoints: ['自回归解码', 'Key/Value 缓存', 'PagedAttention', '显存占用'],
    answer: `KV Cache 是 LLM 推理中最重要的优化，解决了自回归解码中的重复计算问题。

**问题背景：**
Transformer 解码是自回归的：生成第 t 个 token 时，需要对前 t-1 个 token 做 attention。若每步都重新计算所有 K、V，计算量为 O(t²)。

**KV Cache 原理：**
每个 token 经过 attention 层的 K、V 投影结果不会改变（因为 token embedding 固定），因此可以缓存下来，解码时只需计算新 token 的 K、V 并追加到缓存，attention 计算降为 O(t)。

**内存分析（以 LLaMA-2 7B 为例）：**
\`\`\`
每层 KV: 2 × seq_len × d_model × sizeof(float16)
= 2 × 2048 × 4096 × 2 bytes = 32MB/层
32层合计 = 1GB（单 batch 单序列）
\`\`\`
并发请求越多、序列越长，KV Cache 显存越大。

**挑战与解决方案：**

1. **内存碎片**：传统静态分配方式浪费严重
   → **PagedAttention**（vLLM）：将 KV Cache 分成固定大小的"页"，按需分配，显存利用率从 ~40% 提升到 ~90%

2. **长序列**：4K → 128K context，KV Cache 随序列线性增长
   → **Sliding Window Attention**、**StreamingLLM** 等方案

3. **批处理**：不同序列长度导致内存分配不均
   → 连续批处理（Continuous Batching）动态调度

**MQA / GQA：** 多个查询头共享一组 KV 头（Grouped-Query Attention），如 LLaMA-2 70B 使用 GQA，KV Cache 大小降至 MHA 的 1/8。`,
  },
  {
    id: 8,
    category: '评估与对齐',
    question: 'LLM 评估有哪些主要方法？各自的优缺点是什么？',
    difficulty: 'mid',
    hint: '选一个具体任务，先想想自动评分和人工评价分别擅长发现什么错误，再考虑两者冲突时怎么判断。',
    keyPoints: ['基准测试', 'LLM-as-Judge', '人工评估', 'RLHF 奖励信号'],
    answer: `LLM 评估是当前研究的核心难题，"指标好不代表模型好"是业界共识。

**主要评估方法：**

**1. 标准基准测试（Benchmark）**
- MMLU（知识理解）、GSM8K（数学推理）、HumanEval（代码）、HellaSwag（常识推理）
- **优点**：可重复、便于比较、自动化
- **缺点**：易于"数据污染"（训练集混入测试题）；测试集固定后模型会过拟合；不能反映真实使用体验

**2. LLM-as-Judge**
用更强的 LLM（如 GPT-4）对模型输出进行评分或偏好对比（MT-Bench、AlpacaEval）。
- **优点**：可评估开放式问题；成本远低于人工；可扩展
- **缺点**：Judge 自身有偏见（位置偏置、风格偏置）；强模型可能青睐与自己相似的输出

**3. 人工评估**
Chatbot Arena：让真实用户盲测两个模型，选出更好的，用 ELO 计分。
- **优点**：最接近真实使用；能捕捉细微质量差异
- **缺点**：成本高、速度慢、主观性强、难以规模化

**4. 垂直领域专项评估**
针对特定任务设计评测（如医疗 QA 准确性、代码执行通过率、事实核查）。
- **优点**：针对性强，与业务直接相关
- **缺点**：领域覆盖有限，难以综合衡量

**行业现状：** 单一指标无法全面描述模型能力，主流做法是组合多个评估维度，同时关注安全性（TruthfulQA、红队测试）和效率（推理速度、显存占用）。`,
  },
]
