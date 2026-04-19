import { useState } from 'react';
import ForensicDashboard from '@/components/ForensicDashboard';
import LandingPage from '@/components/LandingPage';

export default function App() {
  const [hasLaunched, setHasLaunched] = useState(false);

  if (!hasLaunched) {
    return <LandingPage onLaunch={() => setHasLaunched(true)} />;
  }

  return <ForensicDashboard />;
}
