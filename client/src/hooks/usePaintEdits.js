import { useCallback, useState } from 'react';
import { skinParts } from '../constants/skinParts';
import { loadSession } from '../lib/sessionStore';

// Saved paint, stored per source skin and part:
//   { [sourceSkinUrl]: { [part]: { url, model } } }
// `url` is a full 64x64 skin of which only that part's region is used, and
// `model` is the arm width it was painted on.
// Keying by source means swapping a part hides its paint and swapping back
// restores it. Parts with no source skin use the key ''.
export const usePaintEdits = (skins, selectedParts) => {
  const [paint, setPaint] = useState(() => loadSession().paint);

  // Records an edited skin. Parts not in `changedParts` match their source, so
  // any paint they had is dropped.
  const savePaint = useCallback(
    (url, changedParts, model) =>
      setPaint((current) => {
        const next = { ...current };
        for (const part of skinParts) {
          const source = skins[selectedParts[part]] ?? '';
          next[source] = { ...next[source] };
          if (changedParts.includes(part)) next[source][part] = { url, model };
          else delete next[source][part];
        }
        return next;
      }),
    [skins, selectedParts]
  );

  const hasPaint = useCallback(
    (source) => Object.keys(paint[source] ?? {}).length > 0,
    [paint]
  );

  const removePaint = useCallback(
    (source) =>
      setPaint((current) => {
        const next = { ...current };
        delete next[source];
        return next;
      }),
    []
  );

  return { paint, savePaint, removePaint, hasPaint };
};
