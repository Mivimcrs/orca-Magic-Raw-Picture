// The panel <-> worker contract, declared once: src/panel.tsx and src/worker.ts both read it.

export {}

export type AssetSummary = {
  id: string
  file: string
  prompt: string
  model: string
  width: number
  height: number
  format: string
  alpha: boolean
  bytes: number
  createdAt: number
  tags: string[]
  note: string
  referenceCount: number
  interfaceName: string
  interfaceKind: string
}

export type InterfaceSummary = {
  id: string
  name: string
  kind: 'cloud' | 'local'
  kindLabel: string
  baseUrl: string
  defaultModel: string
  models: string[]
  enabled: boolean
  isDefault: boolean
  workflows?: Record<string, string>
  keyReady: boolean
  keyMask: string
  keyEnvName: string
}

export type SettingsShape = {
  version: number
  interfaces: Array<Record<string, unknown>>
  defaultInterface: string
  defaultSize: string
  defaultCount: number
}

declare module 'orca' {
  interface PluginRequests {
    'assets.list': {
      input: { q?: string; tag?: string; sessionOnly?: boolean }
      output: { assets: AssetSummary[]; total: number; tags: string[]; root: string }
    }
    'assets.thumbnail': {
      input: { id: string }
      output: { dataUrl?: string; tooLarge?: boolean; bytes?: number }
    }
    'assets.annotate': {
      input: { id: string; tags?: string[]; note?: string }
      output: { ok: true }
    }
    'assets.delete': {
      input: { id: string }
      output: { ok: true }
    }
    'assets.exportFile': {
      input: { id: string }
      output: { data?: string; name?: string; mime?: string; tooLarge?: boolean; path?: string }
    }
    'settings.get': {
      output: {
        interfaces: InterfaceSummary[]
        defaultInterface: string
        defaultSize: string
        defaultCount: number
        libraryRoot: string
      }
    }
    'settings.saveInterface': {
      input: { iface: Record<string, unknown> }
      output: { settings: SettingsShape }
    }
    'settings.removeInterface': {
      input: { id: string }
      output: { settings: SettingsShape }
    }
    'settings.setDefault': {
      input: { id: string }
      output: { settings: SettingsShape }
    }
    'settings.saveDefaults': {
      input: { defaultSize?: string; defaultCount?: number }
      output: { settings: SettingsShape }
    }
    'key.save': {
      input: { interfaceId: string; key: string }
      output: { mask: string }
    }
    'key.clear': {
      input: { interfaceId: string }
      output: { ok: true }
    }
    'models.pull': {
      input: { interfaceId: string }
      output: { models: string[]; source: 'cloud' | 'comfyui' }
    }
    'comfy.probe': {
      input: { interfaceId: string }
      output: { version: string; devices: string[] }
    }
    'library.validate': {
      input: { root: string }
      output: { ok: boolean; error: string; root: string }
    }
    'library.move': {
      input: { root: string }
      output: Record<string, unknown>
    }
    'library.switchOnly': {
      input: { root: string }
      output: { root: string }
    }
    'library.reset': {
      output: { root: string }
    }
    'generate.start': {
      input: {
        prompt: string
        images?: string[]
        size?: string
        count?: number
        transparent?: boolean
        model?: string
        interface?: string
        tags?: string[]
        note?: string
        slot?: string
      }
      output: { id: string }
    }
  }
  interface PluginPanelEvents {
    'assets.changed': { id: string }
    'settings.changed': Record<string, never>
    'generate.progress': { id: string; stage: string }
    'generate.done': { id: string; result: { lines: string; assets: Array<{ id: string; file: string; width: number; height: number; format: string }> } }
    'generate.failed': { id: string; error: string }
  }
}
