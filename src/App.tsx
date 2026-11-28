import { ActivityLogView } from './components/ActivityLogView';
import { AdminView } from './components/AdminView';
import { AgentEntryView } from './components/AgentEntryView';
import { AuthGate } from './components/AuthGate';
import { CarteWilayasView } from './components/CarteWilayasView';
import { DgDashboard } from './components/DgDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InternalMessagesView } from './components/InternalMessagesView';
import { NotificationToastContainer } from './components/NotificationToastContainer';
import { SidebarLayout } from './components/SidebarLayout';
import { DgiProvider, useDgi } from './context/DgiContext';

function WorkspaceRouter() {
  const { profile, activeWorkspace } = useDgi();

  if (!profile) return null;

  if (profile.role === 'admin') {
    if (activeWorkspace === 'carte') return <CarteWilayasView />;
    if (activeWorkspace === 'agent') return <AgentEntryView />;
    if (activeWorkspace === 'admin') return <AdminView />;
    if (activeWorkspace === 'activity') return <ActivityLogView />;
    if (activeWorkspace === 'messages') return <InternalMessagesView />;
    return <DgDashboard />;
  }

  if (profile.role === 'dg') {
    if (activeWorkspace === 'carte') return <CarteWilayasView />;
    return <DgDashboard />;
  }

  if (profile.role === 'agent') {
    if (activeWorkspace === 'messages') return <InternalMessagesView />;
    return <AgentEntryView />;
  }

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <DgiProvider>
        <AuthGate>
          <SidebarLayout>
            <WorkspaceRouter />
          </SidebarLayout>
        </AuthGate>
        <NotificationToastContainer />
      </DgiProvider>
    </ErrorBoundary>
  );
}
