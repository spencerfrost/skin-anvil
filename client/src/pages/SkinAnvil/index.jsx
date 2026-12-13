import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HistoryButtons from '../../components/HistoryButtons';
import SkinEditorModal from '../../components/SkinEditor/SkinEditorModal';
import { useProject } from '../../hooks/useProject';
import { mergeProject } from '../../lib/mergeProject';
import { isEmpty } from '../../lib/project';
import ErrorSection from './components/ErrorSection';
import Footer from './components/Footer';
import Header from './components/Header';
import MergedSkinSection from './components/MergedSkinSection';
import SkinPreviewSection from './components/SkinPreviewSection';
import SkinUploaderSection from './components/SkinUploaderSection';

const TEXT_FIELDS =
  'input:not([type="file"], [type="range"], [type="checkbox"]), textarea';

const SkinAnvilPage = () => {
  // Where the undo history was when the editor opened; null while it's closed.
  // The editor can't undo past it, or it could remove the skin being painted.
  const [editorStart, setEditorStart] = useState(null);
  const isEditorOpen = editorStart !== null;
  const {
    project,
    isLoading,
    nextId,
    canUndo,
    canRedo,
    undo,
    redo,
    setSkin,
    deleteSkin,
    selectPart,
    setArmModel,
    loadExample,
    commitPaint,
  } = useProject(editorStart ?? 0);

  const { merged, original, error } = useMemo(() => {
    try {
      return {
        merged: mergeProject(project),
        original: mergeProject(project, { withPaint: false }),
      };
    } catch (err) {
      return { error: `Error building merged skin: ${err.message}` };
    }
  }, [project]);
  const mergedSkinUrl = merged?.url;

  // The editor has its own shortcuts
  useEffect(() => {
    if (isEditorOpen) return;
    const handleKeyDown = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.target.closest?.(TEXT_FIELDS)) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditorOpen, undo, redo]);

  const openEditor = useCallback(() => setEditorStart(nextId), [nextId]);
  const closeEditor = useCallback(() => setEditorStart(null), []);

  return (
    <div
      className="min-h-screen bg-minecraft bg-cover bg-center bg-fixed p-2 sm:p-4"
      data-testid="skin-anvil"
    >
      <div className="md:container mx-auto">
        <Header />

        <main>
          <div
            className="mb-2 flex justify-center gap-1"
            role="group"
            aria-label="History"
          >
            <HistoryButtons
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={undo}
              onRedo={redo}
            />
          </div>

          {!isLoading && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 sm:gap-4">
              <SkinUploaderSection
                skins={project.skins}
                selectedParts={project.selectedParts}
                handleSkinUpload={setSkin}
                handleSkinDelete={deleteSkin}
                handlePartSelection={selectPart}
              />
              <SkinPreviewSection
                skinUrl={mergedSkinUrl}
                model={merged?.model}
                onModelChange={setArmModel}
                onEdit={mergedSkinUrl ? openEditor : undefined}
                onLoadExample={isEmpty(project) ? loadExample : undefined}
              />
            </div>
          )}

          <ErrorSection error={error} />

          <MergedSkinSection skinUrl={mergedSkinUrl} />
        </main>

        <Footer />
      </div>

      {isEditorOpen && mergedSkinUrl && (
        <SkinEditorModal
          // The 3D view is built for one arm width, which a skin that was still
          // being fetched can change
          key={merged.model}
          skin={merged}
          original={original}
          onCommit={commitPaint}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onClose={closeEditor}
        />
      )}
    </div>
  );
};

export default React.memo(SkinAnvilPage);
