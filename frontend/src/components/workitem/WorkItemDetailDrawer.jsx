import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import client from '../../api/client';
import useProjectRole from '../../hooks/useProjectRole';
import { useAuthStore } from '../../store/authStore';

export default function WorkItemDetailDrawer({ item, onClose, projectId, onUpdated }) {
  const [storyPoints, setStoryPoints] = useState(item?.story_points ?? 1);
  const [assigneeId, setAssigneeId] = useState(item?.assignee_id || '');
  const [members, setMembers] = useState([]);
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
      setCommentsLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setStoryPoints(item.story_points ?? 1);
    setAssigneeId(item.assignee_id || '');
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

      if (item.type === 'epic') {
        client.get(`/api/projects/${projectId}/items`)
          .then(({ data }) => {
            if (!cancelled) setChildItems(data.filter((workItem) => workItem.parent_id === item.id));
          })
          .catch((error) => {
            if (!cancelled) toast.error(error.response?.data?.detail || 'Unable to load epic progress');
          });
      } else {
        setChildItems([]);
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
      });
      onUpdated?.(data);
      toast.success('Story points updated');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to update story points');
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
  const totalChildPoints = childItems.reduce((total, child) => total + (child.story_points || 0), 0);
  const completedChildPoints = childItems.reduce(
    (total, child) => total + (child.status === 'done' ? child.story_points || 0 : 0),
    0,
  );
  const epicProgress = totalChildPoints
    ? Math.min(100, Math.round((completedChildPoints / totalChildPoints) * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/30">
      <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{item.title}</h2>
          <button className="text-2xl text-gray-400" onClick={onClose} aria-label="Close">×</button>
        </div>
        <dl className="space-y-4 text-sm">
          <div><dt className="text-gray-500">Type</dt><dd className="capitalize">{item.type}</dd></div>
          <div><dt className="text-gray-500">Priority</dt><dd className="capitalize">{item.priority}</dd></div>
          <div><dt className="text-gray-500">Status</dt><dd className="capitalize">{item.status.replace('_', ' ')}</dd></div>
          {item.type === 'epic' && (
            <div>
              <dt className="mb-2 text-gray-500">Epic progress</dt>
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
                    className="mb-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
                  >
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${epicProgress}%` }} />
                  </div>
                  <p>{completedChildPoints} of {totalChildPoints} points done ({childItems.length} items)</p>
                </dd>
              )}
            </div>
          )}
          <div>
            <dt className="mb-2 text-gray-500">Assignee</dt>
            <dd>
              <select className="w-full rounded-lg border p-2" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
                <option value="">Unassigned</option>
                {members.map((member) => <option key={member.user_id} value={member.user_id}>{member.user_name} · {member.role}</option>)}
              </select>
            </dd>
          </div>
          <div>
            <dt className="mb-2 text-gray-500">Story points</dt>
            <dd className="flex gap-2">
              <input className="w-24 rounded-lg border p-2" type="number" min="1" max="100" value={storyPoints} onChange={(event) => setStoryPoints(event.target.value)} />
              <button className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={saving} onClick={saveStoryPoints}>{saving ? 'Saving…' : 'Save'}</button>
            </dd>
          </div>
          {item.description && <div><dt className="text-gray-500">Description</dt><dd>{item.description}</dd></div>}
        </dl>
        <section className="mt-6 border-t border-slate-200 pt-5">
          <h3 className="mb-3 font-semibold text-slate-900">Comments ({comments.length})</h3>
          {commentsLoading ? (
            <p className="text-sm text-slate-500">Loading comments…</p>
          ) : comments.length === 0 ? (
            <p className="text-sm text-slate-500">No comments yet.</p>
          ) : (
            <div className="space-y-3">
              {comments.map((comment) => (
                <article key={comment.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{comment.author_name || 'Unknown'}</p>
                      <time className="text-xs text-slate-500" dateTime={comment.created_at}>
                        {new Date(comment.created_at).toLocaleString()}
                      </time>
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
                className="min-h-20 w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500"
                placeholder="Write a comment..."
              />
              <button
                type="submit"
                disabled={addingComment || !commentText.trim()}
                className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {addingComment ? 'Adding…' : 'Add comment'}
              </button>
            </form>
          )}
        </section>
      </aside>
    </div>
  );
}
