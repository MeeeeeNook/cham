'use client';
import { createContext, useContext, useSyncExternalStore } from 'react';
import { emptyUploads, type UploadQueue } from '@/lib/upload-queue';
export const FormUploads = createContext<UploadQueue | null>(null);
// A nested inline uploader may live in the component that renders <Form>.
// Resolve its actual owning DOM form, never a global "current form".
const queues = new WeakMap<HTMLFormElement, UploadQueue>();
export const bindUploads = (form: HTMLFormElement, queue: UploadQueue) => { queues.set(form, queue); };
export const uploadsFor = (form: HTMLFormElement | null) => form ? queues.get(form) : undefined;
const empty = () => emptyUploads;
const noop = () => () => {};
export function useUploadState(queue: UploadQueue | null = null) {
  const parent = useContext(FormUploads), q = queue ?? parent;
  return useSyncExternalStore(q?.subscribe ?? noop, q?.snapshot ?? empty, empty);
}
export const useUploadQueue = () => useContext(FormUploads);
