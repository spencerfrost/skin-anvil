import { useCallback } from 'react';
import { useToast } from './useToast';

// Returns a function that saves the skin as a PNG and confirms it with a toast
export const useSkinDownload = (skinUrl) => {
  const showToast = useToast();

  return useCallback(() => {
    const link = document.createElement('a');
    link.href = skinUrl;
    link.download = `skin-anvil-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast({
      title: 'Skin Forged!',
      description: 'Your download has started.',
      skinUrl,
    });
  }, [skinUrl, showToast]);
};
