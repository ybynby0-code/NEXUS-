import React from 'react';
import { createRoot } from 'react-dom/client';
import WikiApp from './WikiApp';
import './wiki.css';

createRoot(document.getElementById('wiki-root')!).render(
  <React.StrictMode><WikiApp /></React.StrictMode>,
);