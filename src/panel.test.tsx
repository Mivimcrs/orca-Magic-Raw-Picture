// The panel's own tests: mount the real panel against a mock host with stubbed worker answers.
import { assert, mockHost, mount, test, type TestPanel } from 'orca/testing'
import * as panel from './panel'

let p: TestPanel | undefined

function settingsStub() {
  return {
    interfaces: [], defaultInterface: '', defaultSize: '1024x1536', defaultCount: 1,
    timeoutMs: 300000, kinds: [], comfyAspects: [], workflowSlots: [],
    library: {
      root: 'C:\\assets', source: 'default', custom: '', envRoot: '', defaultRoot: 'C:\\assets',
      locatorPath: '', updatedAt: 0, locked: false, pendingMove: null,
    },
    libraryRoot: 'C:\\assets',
  }
}

test('shows the empty state before any asset exists', async () => {
  p = await mount(panel, {
    host: mockHost({
      requests: {
        'assets.list': { assets: [], total: 0, tags: [], root: 'C:\\assets' },
        'settings.get': settingsStub(),
      },
    }),
  })
  assert.ok(p.summary().join('\n').includes('还没有生图资产'))
  await p.unmount()
  p = undefined
})

test('lists assets when the worker answers', async () => {
  p = await mount(panel, {
    host: mockHost({
      requests: {
        'assets.list': {
          assets: [{
            id: 'a1', file: '20260101-120000-a1.png', prompt: '一只猫', model: 'm',
            width: 1024, height: 1024, format: 'png', alpha: false, bytes: 1000,
            createdAt: Date.now(), tags: ['test'], note: '', referenceCount: 0,
            interfaceName: '云端', interfaceKind: 'cloud',
          }],
          total: 1,
          tags: ['test'],
          root: 'C:\\assets',
        },
        'assets.thumbnail': { tooLarge: true },
        'settings.get': settingsStub(),
      },
    }),
  })
  assert.ok(JSON.stringify(p.tree()).includes('一只猫'))
  await p.unmount()
  p = undefined
})

test('create view auto-pulls all models for the selected interface', async () => {
  let pulls = 0
  p = await mount(panel, {
    host: mockHost({
      requests: {
        'assets.list': { assets: [], total: 0, tags: [], root: 'C:\\assets' },
        'settings.get': {
          ...settingsStub(),
          interfaces: [{
            id: 'cloud1', name: '云端主接口', kind: 'cloud', kindLabel: '云端 API',
            baseUrl: 'https://api.example.com/v1', defaultModel: 'gpt-image-2.6-sunburst',
            models: ['gpt-image-2.6-sunburst'], enabled: true, isDefault: true,
            key: { hasKey: true, masked: '****abcd', source: 'secrets', stored: true, envName: 'IMAGE_ASSETS_KEY_CLOUD1', error: '' },
          }],
          defaultInterface: 'cloud1',
        },
        'models.pull': (input: any) => {
          pulls += 1
          return {
            ok: true, kind: 'cloud', interfaceId: input.interfaceId, defaultModel: 'gpt-image-2.6-sunburst',
            manual: ['gpt-image-2.6-sunburst'], total: 3,
            models: [
              { id: 'gpt-image-2.6-sunburst', known: true, note: '' },
              { id: 'gpt-image-2.6-flare', known: true, note: '' },
              { id: 'nano-banana-2.1', known: true, note: '' },
            ],
          }
        },
      },
    }),
  })
  // 打开创作页 → 触发自动拉取
  await p.press({ text: '创作' })
  await p.settled()
  assert.ok(pulls >= 1, 'should have pulled models at least once')
  const tree = JSON.stringify(p.tree())
  assert.ok(tree.includes('gpt-image-2.6-flare'), 'fetched model appears in select options')
  // 树里文本被拆成分段（["共 ","3"," 个模型"]），压缩后比对
  const flat = tree.replace(/","/g, '').replace(/"/g, '')
  assert.ok(flat.includes('共 3 个模型'), 'model count hint shows')
  await p.unmount()
  p = undefined
})
