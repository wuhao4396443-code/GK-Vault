/// <reference types="vite/client" />

interface Window {
  appWindow?: {
    minimize: () => void
    toggleMaximize: () => void
    close: () => void
  }
}
