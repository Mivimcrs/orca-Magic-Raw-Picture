// Orca 适配层：接口配置存在 Orca storage（settings:own / storage:own），
import type { AnyOrca } from './types'
// 密钥存在 Orca secrets（secrets:own，操作系统钥匙串加密）。
// 形状与旧扩展 settings.json v2 保持一致：{ version:2, interfaces[], defaultInterface, defaultSize, defaultCount }
// 这样共享/配置.js 的 normalize/resolve 逻辑可以直接复用。


import {
  normalizeSettings,
  normalizeInterface,
  resolveInterface as sharedResolveInterface,
  describeInterfaces as sharedDescribeInterfaces,
  KIND_LABEL,
} from './shared/配置.js'

const SETTINGS_KEY = 'settings'

/** 读设置：Orca storage 里的 settings，没有就给出厂默认（空接口列表）。 */
export async function readSettings(orca: AnyOrca): Promise<any> {
  const raw = await orca.storage.get(SETTINGS_KEY)
  return normalizeSettings(raw ?? {})
}

/** 写设置（整体替换 patch 字段）；剥掉 undefined，Orca storage 只收 JSON。 */
export function pureJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(pureJson)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = pureJson(v)
    }
    return out
  }
  return value
}

export async function writeSettings(orca: AnyOrca, patch: Record<string, unknown>): Promise<any> {
  const current = await readSettings(orca)
  const next = normalizeSettings({ ...current, ...patch })
  await orca.storage.set(SETTINGS_KEY, pureJson(next) as never)
  // 返回值也要是纯 JSON（undefined 会面板应答拒绝：non-JSON value）
  return pureJson(next)
}

export async function upsertInterface(orca: AnyOrca, input: Record<string, unknown>): Promise<any> {
  const current = await readSettings(orca)
  const list = Array.isArray(current.interfaces) ? [...current.interfaces] : []
  const normalized = normalizeInterface(input)
  const i = list.findIndex((it: any) => it.id === normalized.id)
  if (i >= 0) list[i] = normalized
  else list.push(normalized)
  return writeSettings(orca, { interfaces: list })
}

export async function removeInterface(orca: AnyOrca, id: string): Promise<any> {
  const current = await readSettings(orca)
  const list = (current.interfaces || []).filter((it: any) => it.id !== id)
  const patch: Record<string, unknown> = { interfaces: list }
  if (current.defaultInterface === id) patch.defaultInterface = ''
  // 接口删了，密钥也删
  await orca.secrets.delete(keySecretName(id)).catch(() => {})
  return writeSettings(orca, patch)
}

export async function setDefaultInterface(orca: AnyOrca, id: string): Promise<any> {
  return writeSettings(orca, { defaultInterface: id })
}

export { sharedResolveInterface as resolveInterface, sharedDescribeInterfaces as describeInterfaces, KIND_LABEL }

// ---- 密钥：Orca secrets，每接口一份 ----

export function keySecretName(interfaceId: string): string {
  // secrets key 形如 key:<接口id>；只允许安全字符
  const id = String(interfaceId || '').replace(/[^A-Za-z0-9_-]/g, '_')
  return `key:${id}`
}

/** 保存密钥（明文只在 worker 内存在，写进加密 secrets）。 */
export async function saveKey(orca: AnyOrca, interfaceId: string, plain: string): Promise<void> {
  await orca.secrets.set(keySecretName(interfaceId), plain)
}

export async function clearStoredKey(orca: AnyOrca, interfaceId: string): Promise<void> {
  await orca.secrets.delete(keySecretName(interfaceId))
}

/** 密钥末 4 位；读不到明文就退回问「是否存在」。 */
export async function keyMask(orca: AnyOrca, interfaceId: string): Promise<string> {
  const v = await orca.secrets.get(keySecretName(interfaceId))
  if (!v) return ''
  return v.length > 4 ? `****${v.slice(-4)}` : '****'
}

export async function hasStoredKey(orca: AnyOrca, interfaceId: string): Promise<boolean> {
  return (await orca.secrets.get(keySecretName(interfaceId))) !== null
}

/** 环境变量回落：IMAGE_ASSETS_KEY_<接口ID大写> */
export function envKeyFor(interfaceId: string): string {
  return `IMAGE_ASSETS_KEY_${String(interfaceId || '').replace(/[^A-Za-z0-9]/g, '_').toUpperCase()}`
}

/** 解析某接口生效密钥：secrets 优先，其次环境变量。 */
export async function resolveApiKey(
  orca: AnyOrca,
  iface: { id: string; kind?: string; name?: string },
): Promise<{ key: string; source: 'secrets' | 'env' | 'none' | 'not-needed'; warning?: string; error?: string }> {
  if (iface.kind === 'local') {
    const fromSecrets = await orca.secrets.get(keySecretName(iface.id))
    if (fromSecrets) return { key: fromSecrets, source: 'secrets' }
    const envKey = String(process.env[envKeyFor(iface.id)] || '').trim()
    if (envKey) return { key: envKey, source: 'env' }
    return { key: '', source: 'not-needed' }
  }
  const fromSecrets = await orca.secrets.get(keySecretName(iface.id))
  const envKey = String(process.env[envKeyFor(iface.id)] || '').trim()
  // 校验放外面（checkKey 在 生成.js），这里只选源
  if (fromSecrets) return { key: fromSecrets, source: 'secrets' }
  if (envKey) return { key: envKey, source: 'env' }
  return {
    key: '',
    source: 'none',
    error: `接口「${iface.name || iface.id}」没有可用密钥：请在面板「设置」里填写，或设置环境变量 ${envKeyFor(iface.id)}`,
  }
}
