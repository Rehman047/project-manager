// AI breakdown results panel.
export default function BreakdownResultPanel({ items = [] }) {
  return <div className="space-y-2">{items.map((item, i) => <div key={item.title || i} className="rounded-lg border border-blue-100 bg-white p-3 text-slate-700"><strong className="text-blue-900">{item.title}</strong><p>{item.description}</p></div>)}</div>;
}
