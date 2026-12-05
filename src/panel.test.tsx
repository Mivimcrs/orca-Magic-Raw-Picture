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
