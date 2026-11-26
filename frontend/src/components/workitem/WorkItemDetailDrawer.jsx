import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../../api/client';
import Button from '../ui/Button';
import Skeleton from '../ui/Skeleton';
import useProjectRole from '../../hooks/useProjectRole';
import { useAuthStore } from '../../store/authStore';

function getLocalDateString() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

export default function WorkItemDetailDrawer({ item, onClose, projectId, onUpdated }) {
  const [storyPoints, setStoryPoints] = useState(item?.story_points ?? 1);
  const [assigneeId, setAssigneeId] = useState(item?.assignee_id || '');
  const [parentId, setParentId] = useState(item?.parent_id || '');
  const [dueDate, setDueDate] = useState(item?.due_date || '');
  const [members, setMembers] = useState([]);
  const [projectItems, setProjectItems] = useState([]);
  const [sprintEndDate, setSprintEndDate] = useState(null);
  const [saving, setSaving] = useState(false);
  const [comments, setComments] = useState([]);
  const [childItems, setChildItems] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [addingComment, setAddingComment] = useState(false);
  const currentUser = useAuthStore((state) => state.user);
  const { can } = useProjectRole();

  useEffect(() => {
    let cancelled = false;
    if (!item) {
      setComments([]);
      setChildItems([]);
      setProjectItems([]);
      setSprintEndDate(null);
      setCommentsLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setStoryPoints(item.story_points ?? 1);
    setAssigneeId(item.assignee_id || '');
    setParentId(item.parent_id || '');
    setDueDate(item.due_date || '');
    setSprintEndDate(null);
    if (projectId) {
      client.get(`/api/projects/${projectId}/members`)
        .then(({ data }) => {
          if (!cancelled) setMembers(data);
        })
        .catch(() => {
          if (!cancelled) setMembers([]);
        });

      setComments([]);
      setCommentsLoading(true);
      client.get(`/api/projects/${projectId}/items/${item.id}/comments`)
        .then(({ data }) => {
          if (!cancelled) setComments(data);
        })
        .catch((error) => {
          if (!cancelled) toast.error(error.response?.data?.detail || 'Unable to load comments');
        })
        .finally(() => {
          if (!cancelled) setCommentsLoading(false);
        });

      client.get(`/api/projects/${projectId}/items`)
        .then(({ data }) => {
          if (cancelled) return;
          setProjectItems(data);
          setChildItems(item.type === 'epic' ? data.filter((workItem) => workItem.parent_id === item.id) : []);
        })
        .catch((error) => {
          if (!cancelled) toast.error(error.response?.data?.detail || 'Unable to load project work items');
        });

      if (item.sprint_id) {
        client.get(`/api/projects/${projectId}/sprints`)
          .then(({ data }) => {
            if (cancelled) return;
            setSprintEndDate(data.find((sprint) => sprint.id === item.sprint_id)?.end_date || null);
          })
          .catch((error) => {
            if (!cancelled) toast.error(error.response?.data?.detail || 'Unable to load sprint dates');
          });
      }
    }

    return () => {
      cancelled = true;
    };
  }, [item, projectId]);

  const saveStoryPoints = async () => {
    setSaving(true);
    try {
      const { data } = await client.put(`/api/projects/${projectId}/items/${item.id}`, {
        story_points: Number(storyPoints) || 1,
        assignee_id: assigneeId || null,
        parent_id: parentId || null,
        due_date: dueDate || null,
      });
      onUpdated?.(data);
      toast.success('Work item updated');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to update work item');
    } finally {
      setSaving(false);
    }
  };

  const addComment = async (event) => {
    event.preventDefault();
    const body = commentText.trim();
    if (!body || !item) return;

    setAddingComment(true);
    try {
      const { data } = await client.post(`/api/projects/${projectId}/items/${item.id}/comments`, { body });
      setComments((current) => [...current, data]);
      setCommentText('');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to add comment');
    } finally {
      setAddingComment(false);
    }
  };

  const deleteComment = async (commentId) => {
    if (!item) return;
    try {
      await client.delete(`/api/projects/${projectId}/items/${item.id}/comments/${commentId}`);
      setComments((current) => current.filter((comment) => comment.id !== commentId));
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to delete comment');
    }
  };

  if (!item) return null;
  const overdue = Boolean(dueDate && item.status !== 'done' && dueDate < getLocalDateString());
  const dueAfterSprint = Boolean(dueDate && sprintEndDate && dueDate > sprintEndDate);
  const parentEpic = projectItems.find((workItem) => workItem.id === item.parent_id && workItem.type === 'epic');
  const epics = projectItems.filter((workItem) => workItem.type === 'epic');
  const totalChildPoints = childItems.reduce((total, child) => total + (child.story_points || 0), 0);
  const completedChildPoints = childItems.reduce(
    (total, child) => total + (child.status === 'done' ? child.story_points || 0 : 0),
    0,
  );
  const epicProgress = totalChildPoints
    ? Math.min(100, Math.round((completedChildPoints / totalChildPoints) * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-sm">
      <aside role="dialog" aria-modal="true" className="drawer-enter h-full w-full max-w-md overflow-y-auto rounded-l-2xl bg-white p-6 shadow-2xl">
        <div className="-mx-6 -mt-6 mb-6 flex items-center justify-between gap-4 rounded-tl-2xl bg-blue-600 px-6 py-4 text-white">
          <h2 className="min-w-0 truncate text-lg font-semibold">{item.title}</h2>
          <button className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={onClose} aria-label="Close drawer">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <dl className="space-y-4 text-sm">
          <div><dt className="text-blue-700/70">Type</dt><dd className="capitalize">{item.type}</dd></div>
          <div><dt className="text-blue-700/70">Priority</dt><dd className="capitalize">{item.priority}</dd></div>
          <div><dt className="text-blue-700/70">Status</dt><dd className="capitalize">{item.status.replace('_', ' ')}</dd></div>
          {parentEpic && <div><dt className="text-blue-700/70">Part of</dt><dd>{parentEpic.title}</dd></div>}
          {item.type === 'epic' && (
            <div>
              <dt className="mb-2 text-blue-700/70">Epic progress</dt>
              {childItems.length === 0 ? (
                <dd className="text-slate-600">No child items</dd>
              ) : (
                <dd>
                  <div
                    role="progressbar"
                    aria-label={`${item.title} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={epicProgress}
                    className="mb-1.5 h-2 overflow-hidden rounded-full bg-blue-100"
                  >
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${epicProgress}%` }} />
                  </div>
                  <p>{completedChildPoints} of {totalChildPoints} points done ({childItems.length} items)</p>
                </dd>
              )}
            </div>
          )}
          <div>
            <dt className="mb-2 text-blue-700/70">Assignee</dt>
            <dd>
              <select className="w-full rounded-xl border border-slate-300 bg-white p-2.5 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
                <option value="">Unassigned</option>
                {members.map((member) => <option key={member.user_id} value={member.user_id}>{member.user_name} · {member.role}</option>)}
              </select>
            </dd>
          </div>
          {item.type !== 'epic' && (
            <div>
              <dt className="mb-2 text-blue-700/70">Epic</dt>
              <dd>
                <select className="w-full rounded-xl border border-slate-300 bg-white p-2.5 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={parentId} onChange={(event) => setParentId(event.target.value)}>
                  <option value="">No epic</option>
                  {epics.map((epic) => <option key={epic.id} value={epic.id}>{epic.title}</option>)}
                </select>
              </dd>
            </div>
          )}
          <div>
            <dt className="mb-2 text-blue-700/70">Due date</dt>
            <dd className="space-y-1.5">
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className={`w-full rounded-xl border p-2.5 ${overdue ? 'border-rose-300 bg-rose-50 text-rose-800 focus:border-rose-500 focus:ring-rose-100' : 'border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100'}`}
              />
              {overdue ? (
                <p className="text-xs font-medium text-rose-700">Overdue</p>
              ) : !dueDate ? (
                <p className="text-xs text-slate-500">No due date</p>
              ) : null}
              {dueAfterSprint && <p className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">Due after sprint ends</p>}
            </dd>
          </div>
          <div>
            <dt className="mb-2 text-blue-700/70">Story points</dt>
            <dd className="flex gap-2">
              <input className="w-24 rounded-xl border border-slate-300 p-2.5 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" type="number" min="1" max="100" value={storyPoints} onChange={(event) => setStoryPoints(event.target.value)} />
              <Button type="button" disabled={saving} onClick={saveStoryPoints}>{saving ? 'Saving…' : 'Save'}</Button>
            </dd>
          </div>
          {item.description && <div><dt className="text-blue-700/70">Description</dt><dd>{item.description}</dd></div>}
        </dl>
        <section className="mt-6 border-t border-blue-100 pt-5">
          <h3 className="mb-3 font-semibold tracking-tight text-slate-900">Comments ({comments.length})</h3>
          {commentsLoading ? (
            <div className="space-y-2"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>
          ) : comments.length === 0 ? (
            <p className="text-sm text-slate-500">No comments yet.</p>
          ) : (
            <div className="space-y-3">
              {comments.map((comment) => (
                <article key={comment.id} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-900/5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                        {comment.author_name?.[0]?.toUpperCase() || 'U'}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800">{comment.author_name || 'Unknown'}</p>
                        <time className="text-xs text-slate-500" dateTime={comment.created_at}>
                          {new Date(comment.created_at).toLocaleString()}
                        </time>
                      </div>
                    </div>
                    {(String(comment.author_id) === String(currentUser?.id) || can('pm')) && (
                      <button
                        type="button"
                        onClick={() => deleteComment(comment.id)}
                        className="text-xs font-medium text-rose-600 hover:text-rose-700"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{comment.body}</p>
                </article>
              ))}
            </div>
          )}
          {can('member') && (
            <form onSubmit={addComment} className="mt-4 space-y-2">
              <label htmlFor="work-item-comment" className="text-sm font-medium text-slate-700">Add a comment</label>
              <textarea
                id="work-item-comment"
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                className="min-h-20 w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                placeholder="Write a comment..."
              />
              <Button
                type="submit"
                disabled={addingComment || !commentText.trim()}
              >
                {addingComment ? 'Adding…' : 'Add comment'}
              </Button>
            </form>
          )}
        </section>
      </aside>
    </div>
  );
}
