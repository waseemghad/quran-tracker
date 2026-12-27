/// <reference types="vite/client" />

// Opening a folder is only possible in Chrome and Edge so far, so TypeScript
// does not describe it yet. Each is optional, because other browsers lack it.
interface Window {
  showDirectoryPicker?: (options?: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
}
interface FileSystemHandle {
  queryPermission?: (options: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (options: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
}
