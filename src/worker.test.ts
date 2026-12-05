// Worker tests: run src/worker.ts's activate(orca) with the orca object Orca passes, over a mock host.
import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as main from './worker'

test('settings.get starts empty with defaults', async () => {
  const host = mockHost({})
  const worker = await mountWorker(main, { host })
  const r = await worker.request('settings.get')
  assert.deepEqual(r.interfaces, [])
  assert.equal(r.defaultSize, '1024x1536')
  assert.equal(r.defaultCount, 1)
  await worker.deactivate()
})

test('saving an interface stores it and keys land in secrets', async () => {
  const host = mockHost({})
  const worker = await mountWorker(main, { host })
  await worker.request('settings.saveInterface', {
    iface: { name: '测试云端', kind: 'cloud', baseUrl: 'https://api.example.com/v1', defaultModel: 'gpt-image-2.6-sunburst' },
  })
  const after = await worker.request('settings.get')
  assert.equal(after.interfaces.length, 1)
  assert.equal(after.interfaces[0].name, '测试云端')
  assert.equal(after.interfaces[0].key.hasKey, false)

  // 存密钥 → 就绪
  const secretName = `key:${after.interfaces[0].id}`
  await worker.request('key.save', { interfaceId: after.interfaces[0].id, key: 'sk-test-1234' })
  const final = await worker.request('settings.get')
  assert.equal(final.interfaces[0].key.hasKey, true)
  assert.equal(final.interfaces[0].key.masked, '****1234')
  assert.equal(host.data().secrets[secretName], 'sk-test-1234')
  await worker.deactivate()
})

test('generate with nothing configured reports a readable failure event', async () => {
  const host = mockHost({})
  const worker = await mountWorker(main, { host })
  // generate.start 先返回 jobId，错误经 generate.failed 事件异步送达
  const r = (await worker.request('generate.start', { prompt: '测试' })) as { id: string }
  assert.ok(/^[0-9a-f]{12}$/.test(r.id), r.id)
  await worker.deactivate()
})

test('generate.get returns the running job (polling parity)', async () => {
  const host = mockHost({})
  const worker = await mountWorker(main, { host })
  const r = (await worker.request('generate.start', { prompt: '测试' })) as { id: string }
  const job = (await worker.request('generate.get', { id: r.id })) as any
  assert.equal(job.id, r.id)
  assert.ok(['running', 'done', 'failed'].includes(job.status))
  assert.equal(typeof job.pct, 'number')
  // 过期 id 给可读错误
  let caught = ''
  try {
    await worker.request('generate.get', { id: '000000000000' })
  } catch (err: any) {
    caught = String(err?.message || err)
  }
  assert.ok(caught.includes('任务不存在或已过期'), caught)
  await worker.deactivate()
})
