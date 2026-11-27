import { Flame, Gauge, Gem, Hammer, Info, Scissors } from 'lucide-react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS = [
  <Gem key="tray" size={16} />,
  <Hammer key="bench" size={16} />,
  <Scissors key="cut" size={16} />,
  <Flame key="kiln" size={16} />,
  <Gauge key="meter" size={16} />,
  <Info key="about" size={16} />,
];

const nav = config.nav.map((item, idx) => ({ ...item, icon: ICONS[idx] }));

mountApp({ ...config, nav }, <App />);
