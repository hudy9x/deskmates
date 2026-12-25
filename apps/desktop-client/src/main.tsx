import '@vo/ui/style.css';
import './app.css';
import { attempt, Toaster } from '@vo/ui';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Bots, BotPage } from './bots/Bots.tsx';
import { SkillsPage } from './bots/Skills.tsx';
import { FilesPage, Folders } from './folders/Folders.tsx';
import { LimitsPage, Rules } from './rules/Rules.tsx';
import { Outdated, Setup } from './setup/Setup.tsx';
import { connect, OS, useApp } from './store.ts';
import { AskPage, MatePage, RepoPage, TaskPage } from './work/Task.tsx';

function App() {
  const v = useApp(s => s.view), p = useApp(s => s.page), [ready, set] = useState(false);
  useEffect(() => { void attempt(connect); }, []);
  if (!v) return null;
  if (v.linked && v.outdated) return <Outdated />;
  if (!v.linked || !v.bots.length) return <Setup ready={ready} onReady={() => set(true)} />;
  switch (p.at) {
    case 'home': return <Bots />;
    case 'folders': return <Folders />;
    case 'rules': return <Rules />;
    case 'limits': return <LimitsPage />;
    case 'files': return <FilesPage />;
    case 'bot': return <BotPage id={p.id} draft={p.draft} />;
    case 'skills': return <SkillsPage key={p.bot} id={p.bot} draft={p.draft} />;
    case 'task': return <TaskPage key={p.id} id={p.id} from={p.from} />;
    case 'repo': return <RepoPage url={p.url} task={p.task} />;
    case 'mate': return <MatePage key={p.id} id={p.id} />;
    case 'ask': return <AskPage key={p.id} id={p.id} />;
  }
}
document.documentElement.dataset.os = OS;
createRoot(document.getElementById('root')!).render(<><App /><Toaster /></>);
