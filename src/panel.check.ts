// `orca plugin check` renders the panel once per scenario, each with the worker on a fresh
// host. Seed what the worker reads so check shows more than the first state.
import { defineCheck } from 'orca/testing'

const oneAsset = [{
  id: 'a1', file: '20260101-120000-a1.png', prompt: '一只橘猫坐在窗台', model: 'gpt-image-2.6-sunburst',
  width: 1024, height: 1536, format: 'png', alpha: false, bytes: 800_000,
  createdAt: Date.now() - 3600_000, tags: ['测试'], note: '', referenceCount: 1,
  interfaceName: '云端主接口', interfaceKind: 'cloud',
}]

export default defineCheck({
  fresh: {
    requests: {
      'assets.list': { assets: [], total: 0, tags: [], root: 'C:\\Users\\me\\Magic Raw Picture' },
    },
  },
  library: {
    requests: {
      'assets.list': { assets: oneAsset, total: 1, tags: ['测试'], root: 'C:\\Users\\me\\Magic Raw Picture' },
      'assets.thumbnail': { tooLarge: true },
    },
  },
  create: {
    requests: {
      'assets.list': { assets: oneAsset, total: 1, tags: ['测试'], root: 'C:\\Users\\me\\Magic Raw Picture' },
    },
    persisted: { plugin: { view: 'create', draftPrompt: '一只橘猫坐在窗台，午后阳光' } },
  },
  settings: {
    requests: {
      'assets.list': { assets: oneAsset, total: 1, tags: ['测试'], root: 'C:\\Users\\me\\Magic Raw Picture' },
    },
    persisted: { plugin: { view: 'settings' } },
  },
})
