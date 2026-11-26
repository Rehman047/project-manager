// AI sprint suggestion panel.
export default function SprintSuggestionPanel({ items = [] }) {
  return <ul className="space-y-2">{items.map((item, i) => <li key={item.work_item_id || i} className="rounded-lg border border-blue-100 bg-white p-3 text-slate-700">{item.title} ({item.story_points} points)</li>)}</ul>;
}
