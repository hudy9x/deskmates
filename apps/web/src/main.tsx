import '@vo/ui/style.css';
import './app.css';
import { attempt, Toaster } from '@vo/ui';
import { useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router';
import { Login, Register } from './account/Account.tsx';
import { Board, NewTask } from './board/Board.tsx';
import { OfficePage } from './office/OfficePage.tsx';
import { ProjectPage } from './project/Project.tsx';
import { NewProject, Projects } from './projects/Projects.tsx';
import { InProject, scope, signIn, useAll, useApp } from './store.ts';
import { TaskPage } from './task/Task.tsx';
import { ReportPage } from './report/Report.tsx';
import { Connect } from './team/Connect.tsx';
import { BotPage, MachinePage, Team } from './team/Team.tsx';

/** Mọi trang bên trong chỉ thấy dữ liệu của dự án trên đường dẫn. */
function OneProject() {
  const s = useAll(), { pid } = useParams(), v = useMemo(() => scope(s, pid), [s, pid]);
  return v ? <InProject key={pid} value={v}><Outlet /></InProject> : <Navigate to="/" replace />;
}
function Inside() {
  const who = useApp(s => s.who), ready = useApp(s => !!s.state), at = useLocation().pathname;
  useEffect(() => { void attempt(signIn); }, []);
  if (who === 'setup') return at === '/login' ? <Login first /> : <Register first />;
  if (who === 'login') return at === '/register' ? <Register /> : <Login />;
  if (!ready) return null;
  return <Routes><Route path="/" element={<Projects />} /><Route path="/new" element={<NewProject />} />
    <Route path="/p/:pid" element={<OneProject />}><Route index element={<OfficePage />} /><Route path="tasks" element={<Board />} /><Route path="tasks/new" element={<NewTask />} /><Route path="tasks/:id" element={<TaskPage />} /><Route path="team" element={<Team />} /><Route path="team/connect" element={<Connect />} /><Route path="team/machine/:id" element={<MachinePage />} /><Route path="team/:id" element={<BotPage />} /><Route path="report" element={<ReportPage />} /><Route path="settings" element={<ProjectPage />} /></Route>
    <Route path="*" element={<Navigate to="/" replace />} /></Routes>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Inside /><Toaster /></BrowserRouter>);
