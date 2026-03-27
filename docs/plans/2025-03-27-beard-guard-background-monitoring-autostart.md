# BeardGuard: バックグラウンド監視とWindows自動起動

## 概要

BeardGuardアプリに以下2つの機能を追加する。

## 機能1: バックグラウンド監視

### 要件

- **A.** ウィンドウを最小化しても監視継続（タスクバーにアイコンあり）
- **C.** 他のアプリの裏側（別タブやウィンドウの裏）でも監視継続

### 現状の問題

- ウィンドウが非表示になると監視が停止する可能性がある
- ブラウザのPage Visibility APIにより、バックグラウンドでrequestAnimationFrameが制限される
- カメラストリームが自動停止する可能性がある

## 機能2: Windows自動起動

### 要件

- Windows起動時に自動的にBeardGuardが起動する
- 最小化状態で起動（オプション）

### 実装方針（検討中）

- Windowsスタートアップフォルダへのショートカット配置
- またはレジストリへの登録
- Electron app.setLoginItemSettings() APIの使用

## 関連ドキュメント

- [Python移行案](2025-03-27-beard-guard-python-migration.md)
- [パフォーマンス最適化](../2025-03-20-beard-guard-status-and-next-steps.md)

## ステータス

- [ ] 要件定義
- [ ] 設計（brainstorming中）
- [ ] 実装
- [ ] テスト
- [ ] デプロイ

## 優先度

中

## 作成日

2025-03-27
