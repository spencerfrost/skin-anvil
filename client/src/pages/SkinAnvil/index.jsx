import React, { useCallback, useEffect, useState } from 'react';
import SkinEditorModal from '../../components/SkinEditor/SkinEditorModal';
import { useMergedSkinTexture } from '../../hooks/useMergedSkinTexture';
import { usePaintEdits } from '../../hooks/usePaintEdits';
import { useSkinManagement } from '../../hooks/useSkinManagement';
import { useToast } from '../../hooks/useToast';
import {
  clearDraft,
  loadDraft,
  saveDraft,
  saveSession,
} from '../../lib/sessionStore';
import ErrorSection from './components/ErrorSection';
import Footer from './components/Footer';
import Header from './components/Header';
import MergedSkinSection from './components/MergedSkinSection';
import SkinPreviewSection from './components/SkinPreviewSection';
import SkinUploaderSection from './components/SkinUploaderSection';

const REMOVE_PAINTED_SKIN_MESSAGE =
  'This will remove the paint you added to this skin. Continue?';

const SkinAnvilPage = () => {
  const {
    skins,
    selectedParts,
    handleSkinUpload,
    handleSkinDelete,
    handlePartSelection,
  } = useSkinManagement();
  const { paint, savePaint, removePaint, hasPaint } = usePaintEdits(
    skins,
    selectedParts
  );
  const { mergedSkinUrl: originalSkinUrl } = useMergedSkinTexture(
    skins,
    selectedParts
  );
  const { mergedSkinUrl, error } = useMergedSkinTexture(
    skins,
    selectedParts,
    paint
  );

  const showToast = useToast();
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  // Unsaved strokes left over from a previous visit, until used or rejected
  const [draft, setDraft] = useState(loadDraft);

  useEffect(() => {
    saveSession({ skins, selectedParts, paint });
  }, [skins, selectedParts, paint]);

  // Reopen the editor where a refresh interrupted it, as long as the merge the
  // draft was painted on is still the current one.
  useEffect(() => {
    if (!draft || isEditorOpen || !originalSkinUrl || !mergedSkinUrl) return;
    if (draft.originalUrl === originalSkinUrl) {
      setIsEditorOpen(true);
    } else {
      setDraft(null);
      clearDraft();
    }
  }, [draft, isEditorOpen, originalSkinUrl, mergedSkinUrl]);

  // Swapping parts only hides paint, but replacing or deleting a skin removes
  // its paint (unless the same skin is also loaded in another slot).
  const guardPaint = useCallback(
    (action) =>
      (index, ...args) => {
        const source = skins[index];
        const isLastCopy = skins.filter((s) => s === source).length === 1;
        if (source && isLastCopy && hasPaint(source)) {
          if (!window.confirm(REMOVE_PAINTED_SKIN_MESSAGE)) return;
          removePaint(source);
        }
        action(index, ...args);
      },
    [skins, hasPaint, removePaint]
  );

  const openEditor = useCallback(() => setIsEditorOpen(true), []);
  const closeEditor = useCallback(() => {
    setIsEditorOpen(false);
    setDraft(null);
    clearDraft();
  }, []);
  const saveEdits = useCallback(
    (dataUrl, changedParts) => {
      savePaint(dataUrl, changedParts);
      closeEditor();
      showToast({
        title: 'Changes Saved!',
        description: 'Your skin has been updated.',
        skinUrl: dataUrl,
      });
    },
    [savePaint, closeEditor, showToast]
  );
  const updateDraft = useCallback(
    (dataUrl) => {
      if (dataUrl) saveDraft({ originalUrl: originalSkinUrl, dataUrl });
      else clearDraft();
    },
    [originalSkinUrl]
  );

  return (
    <div
      className="min-h-screen bg-minecraft bg-cover bg-center bg-fixed p-2 sm:p-4"
      data-testid="skin-anvil"
    >
      <div className="md:container mx-auto">
        <Header />

        <main>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 sm:gap-4">
            <SkinUploaderSection
              skins={skins}
              selectedParts={selectedParts}
              handleSkinUpload={guardPaint(handleSkinUpload)}
              handleSkinDelete={guardPaint(handleSkinDelete)}
              handlePartSelection={handlePartSelection}
            />
            <SkinPreviewSection
              skinUrl={mergedSkinUrl}
              onEdit={mergedSkinUrl ? openEditor : undefined}
            />
          </div>

          <ErrorSection error={error} />

          <MergedSkinSection skinUrl={mergedSkinUrl} />
        </main>

        <Footer />
      </div>

      {isEditorOpen && originalSkinUrl && mergedSkinUrl && (
        <SkinEditorModal
          skinUrl={mergedSkinUrl}
          originalUrl={originalSkinUrl}
          draftUrl={draft?.dataUrl}
          onSave={saveEdits}
          onCancel={closeEditor}
          onDraftChange={updateDraft}
        />
      )}
    </div>
  );
};

export default React.memo(SkinAnvilPage);
