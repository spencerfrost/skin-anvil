import { createContext, useContext } from 'react';

// Does nothing without a ToastProvider, so components can render standalone
export const ToastContext = createContext(() => {});

// Returns showToast({ title, description, skinUrl }). `skinUrl` is optional and
// puts that skin's face on the toast.
export const useToast = () => useContext(ToastContext);
