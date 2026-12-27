// 同梱の型定義は、依存関係に書かれていない svg-maps__common を参照していて解決できない
declare module '@svg-maps/japan' {
  const map: {
    label: string
    viewBox: string
    locations: { id: string; name: string; path: string }[]
  }
  export default map
}
