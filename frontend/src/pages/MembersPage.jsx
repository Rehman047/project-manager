import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';

import client from '../api/client';
import InviteMemberModal from '../components/project/InviteMemberModal';
import MemberList from '../components/project/MemberList';
import Button from '../components/ui/Button';
import PageHeader from '../components/ui/PageHeader';
import { useProjectStore } from '../store/projectStore';

export default function MembersPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const [members, setMembers] = useState([]);
  const [showInvite, setShowInvite] = useState(false);

  useEffect(() => {
    if (!activeProject) return;
    client.get(`/api/projects/${activeProject.id}/members`).then(({ data }) => setMembers(data));
  }, [activeProject]);

  if (!activeProject) return <Navigate replace to="/" />;

  return (
    <section>
      <PageHeader
        eyebrow="Team"
        title="Project members"
        subtitle="Manage roles and assign ownership across the team."
        actions={<Button onClick={() => setShowInvite(true)}>+ Add member</Button>}
      />
      <MemberList members={members} />
      {showInvite && <InviteMemberModal projectId={activeProject.id} onClose={() => setShowInvite(false)} onAdded={(member) => setMembers((current) => [...current, member])} />}
    </section>
  );
}
