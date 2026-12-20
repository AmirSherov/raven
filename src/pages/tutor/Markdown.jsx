import { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

// Models write math as \( \) and \[ \] as often as $ $; normalise to what remark-math understands.
function normalizeMath(s) {
  return s
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => `\n$$\n${m.trim()}\n$$\n`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => `$${m.trim()}$`)
    // a lone "$$...$$" on one line inside text → display block
    .replace(/(^|[^\n])\$\$([^$\n]+)\$\$/g, (_, pre, m) => `${pre}\n$$\n${m.trim()}\n$$\n`);
}

function CodeBlock({ children, className }) {
  const [copied, setCopied] = useState(false);
  const text = String(children).replace(/\n$/, '');
  return (
    <div className="tu-code">
      <div className="tu-code-bar"><span>{(className || '').replace('language-', '') || 'text'}</span>
        <button type="button" onClick={() => { navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>{copied ? '✓' : 'Copy'}</button>
      </div>
      <pre><code>{text}</code></pre>
    </div>
  );
}

const components = {
  a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
  table: ({ children }) => <div className="tu-table"><table>{children}</table></div>,
  code: ({ inline, className, children }) => (inline || !String(children).includes('\n') && !className
    ? <code className="tu-inline-code">{children}</code>
    : <CodeBlock className={className}>{children}</CodeBlock>),
  pre: ({ children }) => <>{children}</>,
};

const katexOptions = { throwOnError: false, strict: 'ignore', output: 'html' };

function Markdown({ text }) {
  return (
    <div className="tu-md">
      <ReactMarkdown remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]]} rehypePlugins={[[rehypeKatex, katexOptions]]} components={components}>
        {normalizeMath(text || '')}
      </ReactMarkdown>
    </div>
  );
}

export default memo(Markdown);
