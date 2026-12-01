import { createRoot } from 'react-dom/client';
import 'bootswatch/dist/sandstone/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'reactflow/dist/style.css';
import '@signalsafe/simulator-theme-bootstrap/styles.css';
import '@signalsafe/tree-spec-editor-theme-bootstrap/styles.css';
import '@signalsafe/content-editor-react/styles.css';
import '@signalsafe/learning-react/lessons/editor/lesson-slides.css';
import './showcase.css';
import { App } from './App.js';

const root = document.getElementById('root');
if (!root) throw new Error('The learning playground root is missing.');
createRoot(root).render(<App />);
