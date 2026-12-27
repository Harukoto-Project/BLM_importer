# BLM Importer

Booth Library Manager (BLM) の `data.db` に、Booth商品ページの情報(タイトル・説明・サムネイル・タグ・カテゴリ等)を一括インポートするWindows専用デスクトップアプリです。

- Electron + Next.js (nextron) + TypeScript
- UIコンポーネント: gluestack-ui (react-native-web上で動作)
- macOS風のカスタムタイトルバー・サイドバーUI
- DB操作: Node.js組み込みの `node:sqlite`

## 仕組み

BLMはアイテムを `b<Booth商品ID>` という名前のフォルダ(例: `b0123456`)で管理しています。本アプリは以下を行います。

1. 設定した「BLMアイテムディレクトリ」内の `b数字` 形式のフォルダを走査
2. `data.db` の `registered_items` テーブルと突き合わせ、未登録のフォルダを検出
3. 未登録の商品IDについて `https://booth.pm/ja/items/<id>.json` から商品情報を取得
4. 取得した情報を `data.db` の各テーブル (`booth_items` / `shops` / `sub_categories` / `parent_categories` / `booth_tags` / `booth_item_tag_relations` / `booth_item_variations` / `booth_item_update_history` / `registered_items`) に反映

既存データの上書き削除は行わず、`INSERT ... ON CONFLICT DO UPDATE` によるアップサートで安全に更新します。

## 設定

設定内容は以下に保存されます。

```
%APPDATA%\org.harukoto\blm_importer\config.json
```

設定項目:

- `dbPath`: BLMの `data.db` のパス (既定: `%APPDATA%\pm.booth.library-manager\data.db`)
- `itemDirectoryPath`: BLMアイテムディレクトリのパス

アプリ内の「設定」画面から選択・保存できます。

## アップデート

「設定」画面の「アップデート」から最新の GitHub Release を確認し、ダウンロードして更新できます。インストーラーは `latest.json` の SHA-256 で検証してから起動します。

GitHub Actions が Windows 版をビルドし、`main` への push で `build-<short_sha>`、`v*` タグでそのタグ、PR では `pr-<番号>` のプレリリースを作成します。

## セットアップ

```bash
npm install
```

## 開発

```bash
npm run dev
```

## ビルド (Windows向けインストーラー作成)

```bash
npm run build
```

`dist/` 配下に NSIS インストーラー (`blm-importer-<version>-setup.exe`) が生成されます。

## ディレクトリ構成

```
main/                 Electronメインプロセス
  services/            設定・DB・Booth API・スキャン・インポートのロジック
  ipc/                 IPCチャンネル定義とハンドラー
renderer/              Next.js (pages router) によるUI
  components/          共通UIコンポーネント (タイトルバー・サイドバー等)
  pages/                home (インポート画面) / settings (設定画面)
  lib/                  renderer側のIPCラッパー・型定義
```
