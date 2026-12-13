import { describe, expect, it } from 'vitest';
import {
  createHistory,
  getProjects,
  record,
  redo,
  replaceLatest,
  undo,
} from '../lib/history';

const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((name) => ({ name }));
const current = (history) => history.present.project;

describe('history', () => {
  it('undoes and redoes, and stops at both ends', () => {
    const history = [b, c].reduce(record, createHistory(a));
    const start = undo(undo(history));
    expect(current(start)).toBe(a);
    expect(undo(start)).toBe(start);
    expect(redo(redo(start))).toEqual(history);
    expect(redo(history)).toBe(history);
  });

  it('drops undone steps on a new one, without reusing their ids', () => {
    const history = record(createHistory(a), b);
    const next = record(undo(history), c);
    expect(getProjects(next)).toEqual([a, c]);
    expect(next.present.id).toBeGreaterThan(history.present.id);
  });

  it('adds nothing when the project is the same', () => {
    const history = createHistory(a);
    expect(record(history, a)).toBe(history);
    expect(replaceLatest(history, a)).toBe(history);
  });

  it('replaces the latest step, or removes it when it is undone', () => {
    const history = [b, c].reduce(record, createHistory(a));
    const replaced = replaceLatest(history, d);
    expect(getProjects(replaced)).toEqual([a, b, d]);
    expect(replaced.present.id).toBe(history.present.id);
    expect(getProjects(replaceLatest(replaced, b))).toEqual([a, b]);
  });

  it('can be limited to steps made after some point', () => {
    const opened = undo([b, c].reduce(record, createHistory(a)));
    const since = opened.nextId;
    expect(undo(opened, since)).toBe(opened);
    expect(redo(opened, since)).toBe(opened); // c was made before
    const painted = record(opened, d);
    const undone = undo(painted, since);
    expect(current(undone)).toBe(b);
    expect(undo(undone, since)).toBe(undone);
    expect(redo(undone, since)).toEqual(painted);
  });

  it('keeps the last 100 steps', () => {
    let history = createHistory(a);
    for (let i = 0; i < 150; i++) history = record(history, { i });
    expect(history.past).toHaveLength(100);
    for (let i = 0; i < 150; i++) history = undo(history);
    expect(current(history)).toEqual({ i: 49 });
  });
});
