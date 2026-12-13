import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as History from '../lib/history';
import { cachePixels, decodeImage, keepOnly } from '../lib/imageCache';
import { mergeProject } from '../lib/mergeProject';
import * as Project from '../lib/project';
import {
  clearDraft,
  loadDraft,
  loadSession,
  saveSession,
} from '../lib/sessionStore';
import { diffParts } from '../lib/skinPixels';

// Decodes images without failing: returns the pixels and the unreadable URLs.
const decodeAll = async (urls) => {
  const pixels = new Map();
  const badUrls = new Set();
  await Promise.all(
    urls.map(async (url) => {
      try {
        pixels.set(url, await decodeImage(url));
      } catch (error) {
        console.warn('Skipped a saved image:', error);
        badUrls.add(url);
      }
    })
  );
  return { pixels, badUrls };
};

// The edit that turns a project into an old version's draft, or null if the
// draft was painted on a different skin.
const readDraft = async (project, draft) => {
  const merged = mergeProject(project);
  const original = mergeProject(project, { withPaint: false });
  if (draft.originalUrl !== original.url) return null;
  const [pixels, before, unpainted] = await Promise.all(
    [draft.dataUrl, merged.url, original.url].map(decodeImage)
  );
  return {
    url: draft.dataUrl,
    pixels,
    model: merged.model,
    parts: diffParts(pixels, before),
    changedParts: diffParts(pixels, unpainted),
  };
};

// Owns the project and its undo history, and autosaves it. Nothing is saved
// until `isLoading` is false, so a slow start can't overwrite saved work.
// `undoSince` limits undo and redo to history entries from that id on.
export const useProject = (undoSince = 0) => {
  const [history, setHistory] = useState(() =>
    History.createHistory(Project.EMPTY_PROJECT)
  );
  const [isLoading, setIsLoading] = useState(
    () => !Project.isEmpty(loadSession()) || loadDraft() !== null
  );
  // The newest history, which may not have rendered yet
  const historyRef = useRef(history);

  // Images are cached in the same step that adds their URLs to the project
  const update = useCallback((next, pixels = []) => {
    for (const [url, data] of pixels) cachePixels(url, data);
    historyRef.current = next;
    keepOnly(History.getProjects(next).flatMap(Project.getImageUrls));
    setHistory(next);
  }, []);

  const apply = useCallback(
    (change, pixels) => {
      const current = historyRef.current;
      update(History.record(current, change(current.present.project)), pixels);
    },
    [update]
  );

  // Adds painted pixels (see Project.commitPaint) as a step. With `replace`, the
  // latest step is redone with this edit instead.
  const commitPaint = useCallback(
    ({ pixels, ...edit }, { replace = false } = {}) => {
      const current = historyRef.current;
      const { project } = replace ? current.past.at(-1) : current.present;
      const step = replace ? History.replaceLatest : History.record;
      update(step(current, Project.commitPaint(project, edit)), [
        [edit.url, pixels],
      ]);
    },
    [update]
  );

  useEffect(() => {
    if (!isLoading) return;
    let cancelled = false;
    const load = async () => {
      const saved = loadSession();
      const { pixels, badUrls } = await decodeAll(Project.getImageUrls(saved));
      if (cancelled) return;
      const project = Project.dropImages(saved, badUrls);
      update(History.createHistory(project), pixels);

      const draft = loadDraft();
      if (draft) {
        const edit = await readDraft(project, draft).catch(() => null);
        if (cancelled) return;
        if (edit) {
          commitPaint(edit);
          saveSession(historyRef.current.present.project);
        }
        clearDraft();
      }
      setIsLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [isLoading, update, commitPaint]);

  const { project } = history.present;
  useEffect(() => {
    if (!isLoading) saveSession(project);
  }, [isLoading, project]);

  const actions = useMemo(
    () => ({
      // Rejects if the image can't be read as a skin
      setSkin: async (index, url) => {
        const pixels = await decodeImage(url);
        apply((p) => Project.setSkin(p, index, url), [[url, pixels]]);
      },
      deleteSkin: (index) => apply((p) => Project.deleteSkin(p, index)),
      selectPart: (part, index) =>
        apply((p) => Project.selectPart(p, part, index)),
      setArmModel: (model) => apply((p) => Project.setArmModel(p, model)),
      loadExample: async () => {
        const example = Project.loadExample();
        const { pixels } = await decodeAll(Project.getImageUrls(example));
        apply(() => example, pixels);
      },
      undo: () => update(History.undo(historyRef.current, undoSince)),
      redo: () => update(History.redo(historyRef.current, undoSince)),
    }),
    [apply, update, undoSince]
  );

  return {
    project,
    isLoading,
    nextId: history.nextId,
    canUndo: History.canUndo(history, undoSince),
    canRedo: History.canRedo(history, undoSince),
    commitPaint,
    ...actions,
  };
};
