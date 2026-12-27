# 酒蔵制覇マップ

47都道府県の酒蔵めぐりを、日本地図で記録する Web アプリです。サーバーを持たず、GitHub の無料枠だけで動きます。

- 訪れた蔵の数で都道府県を塗り分け（1蔵でも訪れたら「制覇」）
- 「行った」「行きたい」を、蔵の名前・日付・銘柄・メモと一緒に記録
- 記録はブラウザに保存。非公開の GitHub リポジトリにつなぐと、スマホと PC で同期
- 1つの記録に写真を5枚まで追加（GitHub との同期が必要）
- JSON ファイルでのバックアップと復元（写真は含まない）

## 構成

| 役割 | 場所 |
| --- | --- |
| コード | このリポジトリ |
| 配信 | GitHub Pages（main への push で GitHub Actions が自動でデプロイ） |
| 訪問記録 | ブラウザの localStorage と、非公開リポジトリ `sake-map-data` の `visits.json`（任意） |
| 写真 | `sake-map-data` の `photos/`。端末にも控えを残す（IndexedDB） |

訪問記録とトークンは、このリポジトリには入りません。

## 公開のしかた（最初の1回）

1. リポジトリを Public にする（無料プランの GitHub Pages は公開リポジトリでしか使えないため）
2. Settings → Pages → Source を「GitHub Actions」にする
3. Actions の「CI / Deploy」を手動で実行する

## スマホと PC の同期（任意）

1. GitHub で **Private** のリポジトリ `sake-map-data` を作る（中身は空でよい）
2. [Fine-grained token](https://github.com/settings/personal-access-tokens/new) を作る
   - Repository access: Only select repositories → `sake-map-data` だけ
   - Permissions: Contents → Read and write
   - Expiration: 任意（切れたら作り直して再接続する。記録は消えない）
3. アプリの「設定」で `ユーザー名/sake-map-data` とトークンを入力する。使う端末ごとに行う

トークンは端末のブラウザに保存されます。端末をなくしたときは、GitHub でトークンを削除してください。

同じ記録を複数の端末で編集した場合は、あとから更新した方が残ります。変更のたびにコミットされるので、過去の状態は `sake-map-data` の履歴から取り出せます。

## 写真

- 長辺 1600px の JPEG に縮小して保存する。撮影場所などの埋め込み情報は残らない
- 圏外で追加した写真は端末に置き、次の同期で送る
- 記録から外しても、ファイルは `sake-map-data` に残る（誤って消したときに取り出せる）
- GitHub はリポジトリを 1GB 未満に保つことを推奨している

## 開発

Node.js 22 を使います。

```sh
npm ci
npm run dev    # 開発サーバー
npm test       # テスト
npm run build  # 型チェックとビルド
```

- `src/domain`: 都道府県・訪問記録・進み具合の計算（画面にも保存先にも依存しない）
- `src/storage`: localStorage と GitHub への保存
- `src/components`: 画面

## 地図データ

[svg-maps](https://github.com/VictorCazanave/svg-maps) の日本地図（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）を加工して使っています。元データで沖縄県に入っている奄美群島は、鹿児島県に移しています。
