import { useCallback, useRef, useState } from 'react';

const MAX_HISTORY = 40;

interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function useHistoryState<T>(initialState: T) {
  const [history, setHistory] = useState<HistoryStack<T>>({
    past: [],
    present: initialState,
    future: [],
  });

  const batchSnapshotRef = useRef<T | null>(null);
  const inBatchRef = useRef(false);

  const set = useCallback((nextOrUpdater: T | ((prev: T) => T), recordHistory = true) => {
    setHistory((curr) => {
      const next =
        typeof nextOrUpdater === 'function'
          ? (nextOrUpdater as (p: T) => T)(curr.present)
          : nextOrUpdater;

      if (Object.is(next, curr.present)) return curr;

      if (!recordHistory || inBatchRef.current) {
        return { ...curr, present: next };
      }

      return {
        past: [...curr.past.slice(-(MAX_HISTORY - 1)), curr.present],
        present: next,
        future: [],
      };
    });
  }, []);

  const beginBatch = useCallback(() => {
    if (inBatchRef.current) return;
    inBatchRef.current = true;
    setHistory((curr) => {
      batchSnapshotRef.current = curr.present;
      return curr;
    });
  }, []);

  const endBatch = useCallback(() => {
    if (!inBatchRef.current) return;
    inBatchRef.current = false;
    setHistory((curr) => {
      const snapshot = batchSnapshotRef.current;
      batchSnapshotRef.current = null;
      if (snapshot === null || Object.is(snapshot, curr.present)) {
        return curr;
      }
      return {
        past: [...curr.past.slice(-(MAX_HISTORY - 1)), snapshot],
        present: curr.present,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    inBatchRef.current = false;
    batchSnapshotRef.current = null;
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      return {
        past: curr.past.slice(0, -1),
        present: previous,
        future: [curr.present, ...curr.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    inBatchRef.current = false;
    batchSnapshotRef.current = null;
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const next = curr.future[0];
      return {
        past: [...curr.past, curr.present],
        present: next,
        future: curr.future.slice(1),
      };
    });
  }, []);

  const resetHistory = useCallback((newState: T) => {
    inBatchRef.current = false;
    batchSnapshotRef.current = null;
    setHistory({
      past: [],
      present: newState,
      future: [],
    });
  }, []);

  return {
    state: history.present,
    setState: set,
    beginBatch,
    endBatch,
    undo,
    redo,
    resetHistory,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
