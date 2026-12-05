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
  comfy?: Record<string, unknown>
  templates?: Array<{ slot: string; label: string; path: string; source: string; exists: boolean; nodes?: number }>
  key: {
    hasKey: boolean
    masked: string
    source: string
    stored: boolean
    envName: string
    error: string
  }
}

export type LibraryInfo = {
  root: string
  source: string
  custom: string
  envRoot: string
  defaultRoot: string
  locatorPath: string
  updatedAt: number
  locked: boolean
  pendingMove: Record<string, unknown> | null
}

export type ModelInfo = { id: string; known: boolean; group?: string; note?: string }

export type TemplateInfo = { slot: string; label: string; path: string; source: string; exists: boolean; nodes?: number }

export type GenerateJob = {
  id: string
  status: 'running' | 'done' | 'failed'
  phase: string
  pct: number
  startedAt: number
  prompt: string
  interfaceId?: string
  error: string
  result?: { lines: string; assets: Array<{ id: string; file: string; width: number; height: number; format: string }> } | null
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
        timeoutMs: number
        kinds: Array<{ value: string; label: string }>
        comfyAspects: Array<{ label: string; value: string }>
        workflowSlots: Array<{ value: string; label: string }>
        library: LibraryInfo
        libraryRoot: string
      }
    }
    'settings.saveInterface': {
      input: { iface: Record<string, unknown>; apiKey?: string }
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
      input: { defaultSize?: string; defaultCount?: number; timeoutMs?: number }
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
      output: {
        ok: boolean
        kind: 'cloud' | 'local'
        error?: string
        interfaceId: string
        defaultModel?: string
        manual: string[]
        total?: number
        local?: Record<string, string[]>
        models: ModelInfo[]
        templates?: TemplateInfo[]
      }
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
    'generate.get': {
      input: { id: string }
      output: GenerateJob
    }
  }
  interface PluginPanelEvents {
    'assets.changed': { id: string }
    'settings.changed': Record<string, never>
    'generate.progress': { id: string; phase: string; pct: number }
    'generate.done': { id: string; result: { lines: string; assets: Array<{ id: string; file: string; width: number; height: number; format: string }> } }
    'generate.failed': { id: string; error: string }
  }
}
