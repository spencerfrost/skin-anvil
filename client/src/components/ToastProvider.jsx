import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ToastContext } from '../hooks/useToast';

// Also the length of the mc-toast animation, which slides the toast in and out
export const TOAST_DURATION_MS = 4000;
const MAX_TOASTS = 3;

// The 8x8 face of a 64x64 skin at 4px per texel, with the hat layer on top
const SkinFace = ({ skinUrl }) => (
  <span
    aria-hidden="true"
    className="h-8 w-8 shrink-0"
    style={{
      backgroundImage: `url("${skinUrl}"), url("${skinUrl}")`,
      backgroundPosition: '-160px -32px, -32px -32px',
      backgroundSize: '256px 256px',
      imageRendering: 'pixelated',
    }}
  />
);

SkinFace.propTypes = { skinUrl: PropTypes.string.isRequired };

const Toast = ({ id, title, description, skinUrl, onDone }) => {
  useEffect(() => {
    const timer = setTimeout(() => onDone(id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [id, onDone]);

  return (
    <div
      className="mc-toast flex min-h-16 items-center gap-3 px-4 py-2 font-minecraft"
      style={{ animationDuration: `${TOAST_DURATION_MS}ms` }}
    >
      {skinUrl && <SkinFace skinUrl={skinUrl} />}
      <div className="min-w-0">
        <p className="text-yellow-300">{title}</p>
        {description && <p className="text-sm text-white">{description}</p>}
      </div>
    </div>
  );
};

Toast.propTypes = {
  id: PropTypes.number.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  skinUrl: PropTypes.string,
  onDone: PropTypes.func.isRequired,
};

// Game-style notifications in the top right corner, above the editor modal.
// They never take pointer events, so they can't block the controls below them.
const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const showToast = useCallback((toast) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { ...toast, id }].slice(-MAX_TOASTS));
  }, []);
  const removeToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed right-0 top-0 z-[60] flex w-80 max-w-full flex-col overflow-hidden"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} {...toast} onDone={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

ToastProvider.propTypes = { children: PropTypes.node.isRequired };

export default ToastProvider;
