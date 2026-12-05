// 共享内核是零依赖 JS（无类型声明）；worker 面向 any 使用它们。
// Orca 的 orca/worker 类型不带 Node 内建，这里补最常用形状。
export type AnyOrca = any
