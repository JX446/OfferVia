import type { LeetCodeProblem } from './leetcode'

export const llmCodeProblems: LeetCodeProblem[] = [
  {
    id: 1001,
    title: 'Implement Multi-Head Attention',
    titleZh: '手写多头注意力（MHA）',
    difficulty: 'Medium',
    tags: ['Transformer', 'PyTorch', '注意力机制'],
    description: '用 PyTorch 实现标准的多头自注意力模块。要求：输入 x 形状为 (B, T, d_model)，拆成 h 个头各自做缩放点积注意力，拼接后再经过输出投影。支持可选的 attention mask。',
    examples: [
      { input: 'x: (2, 10, 512), num_heads=8', output: '(2, 10, 512)', explanation: '输出与输入形状一致' },
    ],
    hint: '先线性投影出 Q/K/V，再 reshape 成 (B, h, T, d_k) 并转置，算完注意力后再转置回来拼接。注意 d_k = d_model / h。',
    solutions: { Python: `import math
import torch
import torch.nn as nn


class MultiHeadAttention(nn.Module):
    def __init__(self, d_model: int, num_heads: int):
        super().__init__()
        assert d_model % num_heads == 0
        self.d_model = d_model
        self.num_heads = num_heads
        self.d_k = d_model // num_heads

        self.W_q = nn.Linear(d_model, d_model)
        self.W_k = nn.Linear(d_model, d_model)
        self.W_v = nn.Linear(d_model, d_model)
        self.W_o = nn.Linear(d_model, d_model)

    def split_heads(self, x, B, T):
        # (B, T, d_model) -> (B, h, T, d_k)
        return x.view(B, T, self.num_heads, self.d_k).transpose(1, 2)

    def forward(self, x, mask=None):
        B, T, _ = x.shape

        q = self.split_heads(self.W_q(x), B, T)
        k = self.split_heads(self.W_k(x), B, T)
        v = self.split_heads(self.W_v(x), B, T)

        scores = q @ k.transpose(-2, -1) / math.sqrt(self.d_k)
        if mask is not None:
            scores = scores.masked_fill(mask == 0, float("-inf"))

        attn = torch.softmax(scores, dim=-1)
        out = attn @ v  # (B, h, T, d_k)

        out = out.transpose(1, 2).contiguous().view(B, T, self.d_model)
        return self.W_o(out)` },
  },
  {
    id: 1002,
    title: 'Implement Causal Self-Attention',
    titleZh: '手写带因果掩码的注意力',
    difficulty: 'Medium',
    tags: ['Transformer', 'GPT', 'PyTorch'],
    description: '实现 GPT 中使用的因果自注意力（Causal Self-Attention）：每个位置只能看到自己和之前的位置。要求生成上三角掩码，并处理 softmax 前的数值稳定性。',
    examples: [
      { input: 'x: (1, 4, 64), is_causal=True', output: '第 i 个位置的输出只依赖位置 0..i' },
    ],
    hint: '用 torch.triu 构造上三角布尔掩码，把未来位置置为 -inf。注意 scale 用 1/sqrt(d_k)。',
    solutions: { Python: `import math
import torch
import torch.nn as nn


class CausalSelfAttention(nn.Module):
    def __init__(self, d_model: int, num_heads: int):
        super().__init__()
        self.d_k = d_model // num_heads
        self.num_heads = num_heads

        self.qkv = nn.Linear(d_model, 3 * d_model)
        self.proj = nn.Linear(d_model, d_model)

    def forward(self, x):
        B, T, C = x.shape

        q, k, v = self.qkv(x).split(C, dim=2)
        # (B, T, C) -> (B, h, T, d_k)
        def heads(t):
            return t.view(B, T, self.num_heads, self.d_k).transpose(1, 2)

        q, k, v = heads(q), heads(k), heads(v)

        att = (q @ k.transpose(-2, -1)) / math.sqrt(self.d_k)

        # 上三角为 True 的位置代表"未来"，需要屏蔽
        causal = torch.triu(torch.ones(T, T, dtype=torch.bool, device=x.device), diagonal=1)
        att = att.masked_fill(causal, float("-inf"))

        att = torch.softmax(att, dim=-1)
        y = att @ v

        y = y.transpose(1, 2).contiguous().view(B, T, C)
        return self.proj(y)` },
  },
  {
    id: 1003,
    title: 'Implement LoRA Layer',
    titleZh: '手写 LoRA 微调层',
    difficulty: 'Medium',
    tags: ['LoRA', '微调', 'PEFT'],
    description: '实现 LoRA 适配层：冻结原始线性层参数，旁路加入低秩分解 ΔW = B·A，输出为 W₀x + (α/r)·BAx。要求 A 用随机初始化、B 全零初始化，保证训练开始时等价于原模型。',
    examples: [
      { input: 'Linear(512, 512), rank=8, alpha=16', output: '可训练参数 = 8×512 + 512×8 = 8192' },
    ],
    hint: '原始层 requires_grad=False；A 形状 (r, in)，B 形状 (out, r)；缩放系数是 alpha / rank。',
    solutions: { Python: `import math
import torch
import torch.nn as nn


class LoRALinear(nn.Module):
    def __init__(self, base: nn.Linear, rank: int = 8, alpha: int = 16):
        super().__init__()
        self.base = base
        for p in self.base.parameters():
            p.requires_grad = False

        self.scaling = alpha / rank
        in_features = base.in_features
        out_features = base.out_features

        self.A = nn.Parameter(torch.zeros(rank, in_features))
        self.B = nn.Parameter(torch.zeros(out_features, rank))
        nn.init.kaiming_uniform_(self.A, a=math.sqrt(5))
        # B 保持全零：初始 ΔW = B @ A = 0

    def forward(self, x):
        delta = (x @ self.A.T) @ self.B.T
        return self.base(x) + delta * self.scaling


def apply_lora(module: nn.Module, targets=("q_proj", "v_proj"), rank=8, alpha=16):
    for name, child in module.named_children():
        if isinstance(child, nn.Linear) and name in targets:
            setattr(module, name, LoRALinear(child, rank, alpha))
        else:
            apply_lora(child, targets, rank, alpha)` },
  },
  {
    id: 1004,
    title: 'Implement LayerNorm and RMSNorm',
    titleZh: '手写 LayerNorm 与 RMSNorm',
    difficulty: 'Easy',
    tags: ['归一化', 'LLaMA', 'PyTorch'],
    description: '手写 LayerNorm 与 RMSNorm。LayerNorm 沿最后一维计算均值方差并归一化；RMSNorm 不减均值，只用均方根归一化，是 LLaMA 系列采用的方案。',
    examples: [
      { input: 'x: (2, 8, 256)', output: '(2, 8, 256)', explanation: '两种归一化都不改变形状' },
    ],
    hint: '方差用 unbiased=False（有偏估计）；RMSNorm 没有 beta 也没有减均值。',
    solutions: { Python: `import torch
import torch.nn as nn


class LayerNorm(nn.Module):
    def __init__(self, d: int, eps: float = 1e-5):
        super().__init__()
        self.gamma = nn.Parameter(torch.ones(d))
        self.beta = nn.Parameter(torch.zeros(d))
        self.eps = eps

    def forward(self, x):
        mu = x.mean(dim=-1, keepdim=True)
        var = x.var(dim=-1, keepdim=True, unbiased=False)
        return self.gamma * (x - mu) / torch.sqrt(var + self.eps) + self.beta


class RMSNorm(nn.Module):
    def __init__(self, d: int, eps: float = 1e-6):
        super().__init__()
        self.gamma = nn.Parameter(torch.ones(d))
        self.eps = eps

    def forward(self, x):
        rms = torch.sqrt(x.pow(2).mean(dim=-1, keepdim=True) + self.eps)
        return self.gamma * (x / rms)` },
  },
  {
    id: 1005,
    title: 'Implement KV Cache Decoding',
    titleZh: '手写 KV Cache 增量解码',
    difficulty: 'Hard',
    tags: ['推理优化', 'KV Cache', '自回归'],
    description: '实现带 KV Cache 的自回归解码：prefill 阶段缓存所有 K/V，之后每步只输入新 token 并复用缓存，注意力只计算新 token 对全部历史位置的权重。',
    examples: [
      { input: 'prompt_len=5, 继续生成 3 个 token', output: '每步 attention 计算量从 O(T²) 降为 O(T)' },
    ],
    hint: '缓存形状 (B, h, max_len, d_k)，用 cache_len 记录已写入长度；新 token 的 K/V 追加到尾部，attention 的 query 只有 1 个位置。',
    solutions: { Python: `import math
import torch
import torch.nn as nn


class CachedAttention(nn.Module):
    def __init__(self, d_model: int, num_heads: int, max_len: int):
        super().__init__()
        self.num_heads = num_heads
        self.d_k = d_model // num_heads
        self.qkv = nn.Linear(d_model, 3 * d_model)
        self.proj = nn.Linear(d_model, d_model)

        self.register_buffer("k_cache", torch.zeros(1, num_heads, max_len, self.d_k))
        self.register_buffer("v_cache", torch.zeros(1, num_heads, max_len, self.d_k))
        self.cache_len = 0

    def reset(self):
        self.cache_len = 0

    def forward(self, x):
        B, T, C = x.shape
        q, k, v = self.qkv(x).split(C, dim=2)

        q = q.view(B, T, self.num_heads, self.d_k).transpose(1, 2)
        k = k.view(B, T, self.num_heads, self.d_k).transpose(1, 2)
        v = v.view(B, T, self.num_heads, self.d_k).transpose(1, 2)

        end = self.cache_len + T
        self.k_cache[:, :, self.cache_len:end] = k
        self.v_cache[:, :, self.cache_len:end] = v
        self.cache_len = end

        K = self.k_cache[:, :, :end]
        V = self.v_cache[:, :, :end]

        att = (q @ K.transpose(-2, -1)) / math.sqrt(self.d_k)
        if T > 1:  # prefill 阶段需要因果掩码
            causal = torch.triu(torch.ones(T, end, dtype=torch.bool, device=x.device), diagonal=1)
            att = att.masked_fill(causal, float("-inf"))

        att = torch.softmax(att, dim=-1)
        y = att @ V
        y = y.transpose(1, 2).contiguous().view(B, T, C)
        return self.proj(y)` },
  },
  {
    id: 1006,
    title: 'Implement PPO Update Step',
    titleZh: '手写 PPO 更新核心',
    difficulty: 'Hard',
    tags: ['RLHF', 'PPO', '强化学习'],
    description: '实现 PPO 的策略更新核心：用新旧策略概率比构造裁剪目标，配合价值损失和熵正则。要求正确使用 clip、梯度裁剪，并正确处理 advantage。',
    examples: [
      { input: 'ratio=[0.8, 1.5], adv=[1, 1], eps=0.2', output: 'surr1=[0.8,1.5], surr2=[0.8,1.2] → 取 min 后 [0.8,1.2]' },
    ],
    hint: 'ratio = exp(new_logp - old_logp)；目标是 min(ratio·A, clip(ratio, 1-ε, 1+ε)·A)，取负号做梯度下降；advantage 通常要标准化。',
    solutions: { Python: `import torch


def ppo_update(
    model,
    optimizer,
    obs, actions, old_logprobs, advantages, returns,
    clip_eps=0.2,
    vf_coef=0.5,
    ent_coef=0.01,
    epochs=4,
    max_grad_norm=0.5,
):
    # advantage 标准化，降低方差
    advantages = (advantages - advantages.mean()) / (advantages.std() + 1e-8)

    for _ in range(epochs):
        logprobs, values, entropy = model.evaluate(obs, actions)

        ratio = torch.exp(logprobs - old_logprobs)

        surr1 = ratio * advantages
        surr2 = ratio.clamp(1 - clip_eps, 1 + clip_eps) * advantages
        policy_loss = -torch.min(surr1, surr2).mean()

        value_loss = ((values - returns) ** 2).mean()
        entropy_loss = -entropy.mean()

        loss = policy_loss + vf_coef * value_loss + ent_coef * entropy_loss

        optimizer.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), max_grad_norm)
        optimizer.step()` },
  },
]
