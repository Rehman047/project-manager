import { ArrowUpRight, Users } from 'lucide-react';

import Badge from '../ui/Badge';

export default function ProjectCard({ project, onClick }) {
  return (
    <button
      className="group w-full rounded-2xl border-l-2 border-blue-500 bg-white p-5 text-left shadow-sm ring-1 ring-slate-900/5 transition duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="truncate text-base font-semibold tracking-tight text-slate-900">{project.name}</h3>
        <Badge variant="blue">{project.role || 'Project'}</Badge>
      </div>
      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500">{project.description || 'No description provided.'}</p>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <Users size={15} strokeWidth={1.75} aria-hidden="true" />
          {project.member_count ?? '—'} members
        </span>
        <span className="inline-flex items-center gap-1 text-sm font-medium text-blue-700">
          Open <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </span>
      </div>
    </button>
  );
}
