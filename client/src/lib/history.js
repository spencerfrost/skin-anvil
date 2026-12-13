// Undo history of whole projects. Entries are { id, project }, and share the
// data that didn't change between them. Ids only ever increase, so an entry's
// id tells whether it was made after a given moment.
const LIMIT = 100;

export const createHistory = (project) => ({
  past: [],
  present: { id: 0, project },
  future: [],
  nextId: 1,
});

// Adds a step, unless the project is the same one.
export const record = (history, project) => {
  const { past, present, nextId } = history;
  if (project === present.project) return history;
  return {
    past: [...past, present].slice(-LIMIT),
    present: { id: nextId, project },
    future: [],
    nextId: nextId + 1,
  };
};

// Changes the latest step instead of adding one. Going back to the project
// before it removes the step.
export const replaceLatest = (history, project) => {
  const { past, present } = history;
  if (project === present.project) return history;
  const previous = past.at(-1);
  if (project === previous?.project) {
    return {
      ...history,
      past: past.slice(0, -1),
      present: previous,
      future: [],
    };
  }
  return { ...history, present: { ...present, project }, future: [] };
};

// `since` limits undo and redo to entries with that id or a later one.
export const canUndo = ({ past, present }, since = 0) =>
  past.length > 0 && present.id >= since;
export const canRedo = ({ future }, since = 0) =>
  future.length > 0 && future[0].id >= since;

export const undo = (history, since) => {
  const { past, present, future } = history;
  if (!canUndo(history, since)) return history;
  return {
    ...history,
    past: past.slice(0, -1),
    present: past.at(-1),
    future: [present, ...future],
  };
};

export const redo = (history, since) => {
  const { past, present, future } = history;
  if (!canRedo(history, since)) return history;
  return {
    ...history,
    past: [...past, present],
    present: future[0],
    future: future.slice(1),
  };
};

export const getProjects = ({ past, present, future }) =>
  [...past, present, ...future].map(({ project }) => project);
