export type Difficulty = 'Easy' | 'Medium' | 'Hard'
export type Tag = string

export interface LeetCodeProblem {
  id: number
  title: string
  titleZh: string
  difficulty: Difficulty
  tags: Tag[]
  description: string
  examples: { input: string; output: string; explanation?: string }[]
  hint: string
  solutions: Record<string, string>
}

export const problems: LeetCodeProblem[] = [
  {
    id: 1,
    title: 'Two Sum',
    titleZh: '两数之和',
    difficulty: 'Easy',
    tags: ['数组', '哈希表'],
    description: '给定一个整数数组 nums 和一个整数目标值 target，请你在该数组中找出和为目标值 target 的那两个整数，并返回它们的数组下标。',
    examples: [
      { input: 'nums = [2,7,11,15], target = 9', output: '[0,1]', explanation: 'nums[0] + nums[1] == 9' },
      { input: 'nums = [3,2,4], target = 6', output: '[1,2]' },
    ],
    hint: '用哈希表存储已遍历的数，查找 target - num 是否存在。',
    solutions: { TypeScript: `function twoSum(nums: number[], target: number): number[] {
  const map = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (map.has(complement)) return [map.get(complement)!, i];
    map.set(nums[i], i);
  }
  return [];
}`,
      Python: `def two_sum(nums: list[int], target: int) -> list[int]:
    seen = {}
    for i, num in enumerate(nums):
        complement = target - num
        if complement in seen:
            return [seen[complement], i]
        seen[num] = i
    return []` },
  },
  {
    id: 3,
    title: 'Longest Substring Without Repeating Characters',
    titleZh: '无重复字符的最长子串',
    difficulty: 'Medium',
    tags: ['字符串', '滑动窗口', '哈希表'],
    description: '给定一个字符串 s，请你找出其中不含有重复字符的最长子串的长度。',
    examples: [
      { input: 's = "abcabcbb"', output: '3', explanation: '"abc" 是最长子串' },
      { input: 's = "bbbbb"', output: '1' },
    ],
    hint: '滑动窗口：用 Set 记录窗口内字符，右指针扩张，遇重复则左指针右移。',
    solutions: { TypeScript: `function lengthOfLongestSubstring(s: string): number {
  const set = new Set<string>();
  let left = 0, max = 0;
  for (let right = 0; right < s.length; right++) {
    while (set.has(s[right])) set.delete(s[left++]);
    set.add(s[right]);
    max = Math.max(max, right - left + 1);
  }
  return max;
}`,
      Python: `def length_of_longest_substring(s: str) -> int:
    seen = set()
    left = best = 0
    for right, ch in enumerate(s):
        while ch in seen:
            seen.remove(s[left])
            left += 1
        seen.add(ch)
        best = max(best, right - left + 1)
    return best` },
  },
  {
    id: 21,
    title: 'Merge Two Sorted Lists',
    titleZh: '合并两个有序链表',
    difficulty: 'Easy',
    tags: ['链表', '递归'],
    description: '将两个升序链表合并为一个新的升序链表并返回。新链表是通过拼接给定的两个链表的所有节点组成的。',
    examples: [
      { input: 'l1 = [1,2,4], l2 = [1,3,4]', output: '[1,1,2,3,4,4]' },
      { input: 'l1 = [], l2 = []', output: '[]' },
    ],
    hint: '用虚拟头节点，逐步比较两链表头部，小的接上并后移。',
    solutions: { TypeScript: `function mergeTwoLists(l1: ListNode | null, l2: ListNode | null): ListNode | null {
  const dummy = new ListNode(0);
  let cur = dummy;
  while (l1 && l2) {
    if (l1.val <= l2.val) { cur.next = l1; l1 = l1.next; }
    else { cur.next = l2; l2 = l2.next; }
    cur = cur.next;
  }
  cur.next = l1 ?? l2;
  return dummy.next;
}`,
      Python: `def merge_two_lists(l1, l2):
    dummy = ListNode(0)
    cur = dummy
    while l1 and l2:
        if l1.val <= l2.val:
            cur.next, l1 = l1, l1.next
        else:
            cur.next, l2 = l2, l2.next
        cur = cur.next
    cur.next = l1 or l2
    return dummy.next` },
  },
  {
    id: 42,
    title: 'Trapping Rain Water',
    titleZh: '接雨水',
    difficulty: 'Hard',
    tags: ['数组', '双指针', '动态规划', '单调栈'],
    description: '给定 n 个非负整数表示每个宽度为 1 的柱子的高度图，计算按此排列的柱子，下雨之后能接多少雨水。',
    examples: [
      { input: 'height = [0,1,0,2,1,0,1,3,2,1,2,1]', output: '6' },
      { input: 'height = [4,2,0,3,2,5]', output: '9' },
    ],
    hint: '双指针法：左右指针向内收缩，维护 maxLeft/maxRight，当前能存水量 = min(maxL, maxR) - height[i]。',
    solutions: { TypeScript: `function trap(height: number[]): number {
  let left = 0, right = height.length - 1;
  let maxL = 0, maxR = 0, water = 0;
  while (left < right) {
    if (height[left] < height[right]) {
      height[left] >= maxL ? (maxL = height[left]) : (water += maxL - height[left]);
      left++;
    } else {
      height[right] >= maxR ? (maxR = height[right]) : (water += maxR - height[right]);
      right--;
    }
  }
  return water;
}`,
      Python: `def trap(height: list[int]) -> int:
    left, right = 0, len(height) - 1
    max_left = max_right = water = 0
    while left < right:
        if height[left] < height[right]:
            max_left = max(max_left, height[left])
            water += max_left - height[left]
            left += 1
        else:
            max_right = max(max_right, height[right])
            water += max_right - height[right]
            right -= 1
    return water` },
  },
  {
    id: 46,
    title: 'Permutations',
    titleZh: '全排列',
    difficulty: 'Medium',
    tags: ['数组', '回溯'],
    description: '给定一个不含重复数字的数组 nums，返回其所有可能的全排列。',
    examples: [
      { input: 'nums = [1,2,3]', output: '[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]' },
    ],
    hint: '回溯：每层选一个未用的数加入路径，递归直到路径长度等于数组长度。',
    solutions: { TypeScript: `function permute(nums: number[]): number[][] {
  const res: number[][] = [];
  const used = new Array(nums.length).fill(false);
  function bt(path: number[]) {
    if (path.length === nums.length) { res.push([...path]); return; }
    for (let i = 0; i < nums.length; i++) {
      if (used[i]) continue;
      used[i] = true; path.push(nums[i]);
      bt(path);
      path.pop(); used[i] = false;
    }
  }
  bt([]);
  return res;
}`,
      Python: `def permute(nums: list[int]) -> list[list[int]]:
    res, path = [], []
    used = [False] * len(nums)

    def backtrack():
        if len(path) == len(nums):
            res.append(path[:])
            return
        for i, num in enumerate(nums):
            if used[i]:
                continue
            used[i] = True
            path.append(num)
            backtrack()
            path.pop()
            used[i] = False

    backtrack()
    return res` },
  },
  {
    id: 102,
    title: 'Binary Tree Level Order Traversal',
    titleZh: '二叉树的层序遍历',
    difficulty: 'Medium',
    tags: ['树', 'BFS', '队列'],
    description: '给你二叉树的根节点 root ，返回其节点值的层序遍历结果（即逐层地，从左到右访问所有节点）。',
    examples: [
      { input: 'root = [3,9,20,null,null,15,7]', output: '[[3],[9,20],[15,7]]' },
    ],
    hint: '用队列 BFS，每次记录当前层节点数，遍历完一层后将结果存入答案。',
    solutions: { TypeScript: `function levelOrder(root: TreeNode | null): number[][] {
  if (!root) return [];
  const res: number[][] = [];
  const queue = [root];
  while (queue.length) {
    const level: number[] = [];
    const len = queue.length;
    for (let i = 0; i < len; i++) {
      const node = queue.shift()!;
      level.push(node.val);
      if (node.left) queue.push(node.left);
      if (node.right) queue.push(node.right);
    }
    res.push(level);
  }
  return res;
}`,
      Python: `from collections import deque


def level_order(root) -> list[list[int]]:
    if not root:
        return []
    res, queue = [], deque([root])
    while queue:
        level = []
        for _ in range(len(queue)):
            node = queue.popleft()
            level.append(node.val)
            if node.left:
                queue.append(node.left)
            if node.right:
                queue.append(node.right)
        res.append(level)
    return res` },
  },
  {
    id: 200,
    title: 'Number of Islands',
    titleZh: '岛屿数量',
    difficulty: 'Medium',
    tags: ['图', 'DFS', 'BFS', '并查集'],
    description: '给你一个由 "1"（陆地）和 "0"（水）组成的二维网格，请你计算网格中岛屿的数量。岛屿总是被水拦截，并且每座岛屿只能由水平方向和/或垂直方向上相邻的陆地连接形成。',
    examples: [
      { input: 'grid = [["1","1","1","1","0"],["1","1","0","1","0"],["1","1","0","0","0"],["0","0","0","0","0"]]', output: '1' },
    ],
    hint: 'DFS：遍历每个格子，遇到 "1" 则 DFS 把相连陆地都标为 "0"，计数加一。',
    solutions: { TypeScript: `function numIslands(grid: string[][]): number {
  let count = 0;
  function dfs(r: number, c: number) {
    if (r < 0 || c < 0 || r >= grid.length || c >= grid[0].length || grid[r][c] !== '1') return;
    grid[r][c] = '0';
    dfs(r+1,c); dfs(r-1,c); dfs(r,c+1); dfs(r,c-1);
  }
  for (let r = 0; r < grid.length; r++)
    for (let c = 0; c < grid[0].length; c++)
      if (grid[r][c] === '1') { dfs(r, c); count++; }
  return count;
}`,
      Python: `def num_islands(grid: list[list[str]]) -> int:
    rows, cols = len(grid), len(grid[0])

    def dfs(r, c):
        if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":
            return
        grid[r][c] = "0"
        dfs(r + 1, c)
        dfs(r - 1, c)
        dfs(r, c + 1)
        dfs(r, c - 1)

    count = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1":
                dfs(r, c)
                count += 1
    return count` },
  },
  {
    id: 300,
    title: 'Longest Increasing Subsequence',
    titleZh: '最长递增子序列',
    difficulty: 'Medium',
    tags: ['数组', '动态规划', '二分查找'],
    description: '给你一个整数数组 nums ，找到其中最长严格递增子序列的长度。',
    examples: [
      { input: 'nums = [10,9,2,5,3,7,101,18]', output: '4', explanation: '[2,3,7,101]' },
    ],
    hint: 'DP：dp[i] = 以 nums[i] 结尾的 LIS 长度。或用贪心+二分达到 O(n log n)。',
    solutions: { TypeScript: `function lengthOfLIS(nums: number[]): number {
  const tails: number[] = [];
  for (const num of nums) {
    let lo = 0, hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      tails[mid] < num ? (lo = mid + 1) : (hi = mid);
    }
    tails[lo] = num;
  }
  return tails.length;
}`,
      Python: `from bisect import bisect_left


def length_of_lis(nums: list[int]) -> int:
    tails = []
    for num in nums:
        i = bisect_left(tails, num)
        if i == len(tails):
            tails.append(num)
        else:
            tails[i] = num
    return len(tails)` },
  },
]
