function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inline(s: string): string {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
}

/** Turns LaTeX math spans into code so they stay readable instead of showing raw \\[ \\] markers. */
function normalizeMath(s: string): string {
  return s
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, m: string) => `\n\`\`\`\n${m.trim()}\n\`\`\`\n`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, m: string) => {
      const t = m.trim()
      return t ? `\`${t}\`` : ''
    })
}

/** Minimal markdown renderer for AI output: escapes HTML first, no raw tags pass through. */
export function renderMarkdown(input: string): string {
  const lines = normalizeMath(escapeHtml(input)).split('\n')
  const out: string[] = []
  let inCode = false
  let list: 'ul' | 'ol' | null = null

  const closeList = () => {
    if (list) {
      out.push(`</${list}>`)
      list = null
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd()

    if (/^```/.test(line.trim())) {
      if (inCode) {
        out.push('</code></pre>')
        inCode = false
      } else {
        closeList()
        out.push('<pre class="md-code"><code>')
        inCode = true
      }
      continue
    }

    if (inCode) {
      out.push(line)
      continue
    }

    if (!line.trim()) {
      closeList()
      continue
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      closeList()
      out.push('<hr/>')
      continue
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) {
      closeList()
      const level = heading[1].length + 1
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`)
      continue
    }

    const quote = /^&gt;\s?(.*)$/.exec(line)
    if (quote) {
      closeList()
      out.push(`<blockquote>${inline(quote[1])}</blockquote>`)
      continue
    }

    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line)
    if (bullet) {
      if (list !== 'ul') {
        closeList()
        out.push('<ul>')
        list = 'ul'
      }
      out.push(`<li>${inline(bullet[1])}</li>`)
      continue
    }

    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    if (numbered) {
      if (list !== 'ol') {
        closeList()
        out.push('<ol>')
        list = 'ol'
      }
      out.push(`<li>${inline(numbered[1])}</li>`)
      continue
    }

    closeList()
    out.push(`<p>${inline(line)}</p>`)
  }

  closeList()
  if (inCode) out.push('</code></pre>')
  return out.join('\n')
}
