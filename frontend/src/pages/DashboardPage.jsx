import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../api/client';
import CreateProjectModal from '../components/project/CreateProjectModal';
import ProjectCard from '../components/project/ProjectCard';
import { useProjectStore } from '../store/projectStore';

const DEMO_PREFIX = '[Demo] ';

export default function DashboardPage() {
  const navigate = useNavigate();
  const activeProject = useProjectStore((state) => state.activeProject);
  const setActiveProject = useProjectStore((state) => state.setActiveProject);
  const clearActiveProject = useProjectStore((state) => state.clearActiveProject);
  const [projects, setProjects] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [removing, setRemoving] = useState(false);

  const fetchProjects = useCallback(async () => {
    try {
      const { data } = await client.get('/api/projects');
      setProjects(data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to load projects');
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleProjectCreated = (project) => setProjects((current) => [project, ...current]);

  const handleLoadDemo = async () => {
    setSeeding(true);
    try {
      const { data } = await client.post('/api/demo/seed');
      const count = data.created?.length || 0;
      toast.success(
        count > 0
          ? `Loaded ${count} demo project${count === 1 ? '' : 's'}`
          : 'Demo projects are already loaded',
      );
      await fetchProjects();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to load demo data');
    } finally {
      setSeeding(false);
    }
  };

  const handleRemoveDemo = async () => {
    if (!window.confirm('Remove all demo projects and their sample data?')) return;
    setRemoving(true);
    try {
      const { data } = await client.delete('/api/demo');
      if (activeProject?.name?.startsWith(DEMO_PREFIX) || data.removed_projects?.includes(activeProject?.name)) {
        clearActiveProject();
      }
      toast.success(
        data.removed_count > 0
          ? `Removed ${data.removed_count} demo project${data.removed_count === 1 ? '' : 's'}`
          : 'No demo projects to remove',
      );
      await fetchProjects();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to remove demo data');
    } finally {
      setRemoving(false);
    }
  };

  const hasDemoProjects = projects.some((project) => project.name?.startsWith(DEMO_PREFIX));

  return (
    <section>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-semibold text-blue-600">Overview</p>
          <h1 className="text-3xl font-bold text-slate-950">Your projects</h1>
          <p className="mt-2 text-slate-500">Plan work, track delivery, and use AI to unblock teams.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={seeding || removing}
            onClick={handleLoadDemo}
          >
            {seeding ? 'Loading demo…' : 'Load demo data'}
          </button>
          {hasDemoProjects && (
            <button
              className="rounded-xl border border-rose-200 bg-white px-4 py-3 text-sm font-semibold text-rose-600 shadow-sm hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={seeding || removing}
              onClick={handleRemoveDemo}
            >
              {removing ? 'Removing…' : 'Remove demo data'}
            </button>
          )}
          <button
            className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            onClick={() => setShowModal(true)}
          >
            + New project
          </button>
        </div>
      </div>
      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white p-10 text-center text-gray-500">
          <p className="text-base font-medium text-slate-700">No projects yet.</p>
          <p className="mt-2 text-sm text-slate-500">
            Create a project or click <span className="font-semibold text-blue-600">Load demo data</span> to explore sample sprints, backlogs, and AI risk analysis.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onClick={() => {
                setActiveProject(project);
                navigate('/backlog');
              }}
            />
          ))}
        </div>
      )}
      {showModal && <CreateProjectModal onClose={() => setShowModal(false)} onCreated={handleProjectCreated} />}
    </section>
  );
}
