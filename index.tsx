import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import '@fontsource/amiri';
import '@fontsource/aref-ruqaa';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'quill/dist/quill.snow.css';
import './styles.css';

// Ensure KaTeX is accessible globally for Quill and other rich text plugins
if (typeof window !== 'undefined') {
  (window as any).katex = katex;
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
