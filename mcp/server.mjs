// Magic Raw Picture MCP server (stdio)
// 独立零依赖脚本：让 Orca 启动的 Agent 通过 MCP 调用生图资产库的只读能力。
// 由 orca-Magic-Raw-Picture 插件的 contributes.mcpServers 以 `npx -y orca-magic-raw-picture-mcp` 启动。
// MCP 协议：JSON-RPC 2.0 over stdio（换行分隔）。

import { createInterface } from 'node:readline'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const NAME = 'magic_raw_picture'

function libraryRoot() {
  const envRoot = process.env.IMAGE_ASSETS_ROOT?.trim()
  if (envRoot) return path.resolve(envRoot)
  // 与插件共享 location.json 位置指针
  const locatorDir = process.platform === 'win32' && process.env.APPDATA
    ? path.join(process.env.APPDATA, 'openchamber-image-assets')
    : path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'openchamber-image-assets')
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(locatorDir, 'location.json'), 'utf8'))
    if (raw?.root && typeof raw.root === 'string') return path.resolve(raw.root)
  } catch { /* 未设置过 */ }
  return path.join(os.homedir(), 'openchamber-image-assets')
}

function scanAssets(root) {
  const indexDir = path.join(root, '索引')
  let names = []
  try { names = fs.readdirSync(indexDir) } catch { return [] }
  const out = []
  for (const name of names) {
    if (!name.endsWith('.json')) continue
    try {
      const rec = JSON.parse(fs.readFileSync(path.join(indexDir, name), 'utf8'))
      if (rec?.id && fs.existsSync(path.join(root, rec.file || ''))) out.push(rec)
    } catch { /* 跳过坏记录 */ }
  }
  out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  return out
}

function textContent(text) {
  return { content: [{ type: 'text', text }] }
}

const TOOLS = [
  {
    name: 'image_assets_status',
    description: '列出 Magic Raw Picture 资产库状态：位置、资产总数、最近 5 张的提示词与模型。只读。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'image_assets_search',
    description: '按关键词与标签搜索生图资产，返回 id、文件相对路径、提示词、模型、尺寸。只读。',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '关键词（匹配提示词/备注/文件名）' },
        tag: { type: 'string', description: '按标签过滤' },
        limit: { type: 'integer', description: '最多返回几条，默认 20' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'image_assets_read',
    description: '读取一张资产图，返回 base64（data URL）。图大于 4.5MB 时只返回文件绝对路径。',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: '资产 id' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
]

function handleTool(name, args) {
  const root = libraryRoot()
  if (name === 'image_assets_status') {
    const all = scanAssets(root)
    const recent = all.slice(0, 5).map((a) => `- ${a.id}：${(a.prompt || '').slice(0, 60)}（${a.model || '?'}，${a.width}x${a.height}）`)
    return textContent([`资产库：${root}`, `共 ${all.length} 张`, recent.length ? '最近：' : '（还没有资产）', ...recent].join('\n'))
  }
  if (name === 'image_assets_search') {
    let list = scanAssets(root)
    if (args?.tag) list = list.filter((a) => Array.isArray(a.tags) && a.tags.includes(args.tag))
    if (args?.q) {
      const needle = String(args.q).toLowerCase()
      list = list.filter((a) => [a.prompt, a.note, a.file, ...(a.tags || [])].some((s) => typeof s === 'string' && s.toLowerCase().includes(needle)))
    }
    const limit = Math.max(1, Math.min(100, Number(args?.limit) || 20))
    const lines = list.slice(0, limit).map((a) => `${a.id}\t${a.file}\t${(a.prompt || '').slice(0, 50)}\t${a.width}x${a.height}`)
    return textContent([`共 ${list.length} 条（显示前 ${Math.min(limit, list.length)}）：`, ...lines].join('\n'))
  }
  if (name === 'image_assets_read') {
    const rec = scanAssets(root).find((a) => a.id === args?.id)
    if (!rec) throw new Error(`资产不存在：${args?.id}`)
    const abs = path.join(root, rec.file)
    const bytes = fs.readFileSync(abs)
    if (bytes.length > 4_500_000) return textContent(`图太大（${(bytes.length / 1048576).toFixed(1)}MB），请直接读文件：${abs}`)
    const mime = rec.format === 'png' ? 'image/png' : 'image/jpeg'
    return { content: [{ type: 'image', data: bytes.toString('base64'), mimeType: mime }] }
  }
  throw new Error(`未知工具：${name}`)
}

function reply(msg, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }) + '\n')
}
function replyError(msg, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code, message } }) + '\n')
}

const rl = createInterface({ input: process.stdin })
rl.on('line', (line) => {
  const trimmed = line.trim()
  if (!trimmed) return
  let msg
  try { msg = JSON.parse(trimmed) } catch { return }
  try {
    if (msg.method === 'initialize') {
      reply(msg, {
        protocolVersion: msg.params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: NAME, version: '0.1.0' },
      })
    } else if (msg.method === 'notifications/initialized' || msg.method?.startsWith('notifications/')) {
      // 通知不回
    } else if (msg.method === 'tools/list') {
      reply(msg, { tools: TOOLS })
    } else if (msg.method === 'tools/call') {
      reply(msg, handleTool(msg.params?.name, msg.params?.arguments))
    } else if (msg.method === 'ping') {
      reply(msg, {})
    } else if (msg.id !== undefined) {
      replyError(msg, -32601, `method not found: ${msg.method}`)
    }
  } catch (err) {
    replyError(msg, -32000, String(err?.message || err))
  }
})
