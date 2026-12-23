import type { ReactNode } from 'react';
/** Chữ đơn giản thành bài viết: ## mục, ### mục nhỏ, - gạch đầu dòng, 1. thứ tự, > trích, ![chú thích](mã ảnh), **đậm**, [chữ](đường dẫn). Không nhận HTML. */
function line(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/).map((x, i) => {
    if (x.startsWith('**') && x.endsWith('**') && x.length > 4) return <strong key={i}>{x.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(x)) return <em key={i}>{x.slice(1, -1)}</em>;
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(x);
    if (m) return /^(https?:\/\/|\/(?!\/))/.test(m[2]) ? <a key={i} href={m[2]} {...(m[2].startsWith('/') ? {} : { target: '_blank', rel: 'noreferrer nofollow' })}>{m[1]}</a> : m[1];
    return x;
  });
}
export function Md({ text }: { text: string }) {
  const out: ReactNode[] = []; let k = 0;
  for (const b of text.replace(/\r/g, '').replace(/^((?!\d+[.)] |[-•] |> |#)[^\n]+)\n(?=(?:\d+[.)]|[-•]) )/gm, '$1\n\n').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean)) {
    const ls = b.split('\n'), img = /^!\[([^\]]*)\]\(([0-9a-f-]{36})\)$/i.exec(b);
    if (img) out.push(<figure key={k++} style={{ margin: 0 }}><img src={`/anh/${img[2]}`} alt={img[1]} loading="lazy" />{img[1] && <figcaption>{img[1]}</figcaption>}</figure>);
    else if (b.startsWith('### ')) out.push(<h3 key={k++}>{line(b.slice(4))}</h3>);
    else if (b.startsWith('## ')) { out.push(<h2 key={k++}>{line(ls[0].slice(3))}</h2>); if (ls.length > 1) out.push(<p key={k++}>{line(ls.slice(1).join(' '))}</p>); }
    else if (ls.every((l) => /^[-•] /.test(l))) out.push(<ul key={k++}>{ls.map((l, i) => <li key={i}>{line(l.slice(2))}</li>)}</ul>);
    else if (ls.every((l) => /^\d+[.)] /.test(l))) out.push(<ol key={k++}>{ls.map((l, i) => <li key={i}>{line(l.replace(/^\d+[.)] /, ''))}</li>)}</ol>);
    else if (ls.every((l) => l.startsWith('> '))) out.push(<blockquote key={k++}>{line(ls.map((l) => l.slice(2)).join(' '))}</blockquote>);
    else if (ls.length > 1 && ls.every((l) => l.includes(' | '))) out.push(<table key={k++}><tbody>{ls.map((l, i) => <tr key={i}>{l.split(' | ').map((c, j) => i === 0 ? <th key={j}>{line(c)}</th> : <td key={j}>{line(c)}</td>)}</tr>)}</tbody></table>);
    else out.push(<p key={k++}>{ls.flatMap((l, i) => i ? [<br key={`b${i}`} />, ...line(l)] : line(l))}</p>);
  }
  return <div className="md">{out}</div>;
}
