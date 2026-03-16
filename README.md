# superpowers-test

[Superpowers](https://github.com/obra/superpowers) を試すためのプロジェクトです。

## Superpowers とは

エージェント向けのスキルフレームワークとソフトウェア開発手法。brainstorming → design → plan → subagent-driven-development のワークフローで、TDD と YAGNI を重視します。

## プラグイン接続

### Cursor

1. Cursor Agent チャットでプラグインマーケットプレースを開く
2. 「superpowers」で検索
3. インストール

または:

```
/add-plugin superpowers
```

### Claude Code

1. マーケットプレースを登録:

```bash
/plugin marketplace add obra/superpowers-marketplace
```

2. プラグインをインストール:

```bash
/plugin install superpowers@superpowers-marketplace
```

3. 動作確認: 新規セッションで「help me plan this feature」等と聞いてスキルが発動するか確認

## 主なスキル

- **brainstorming** - 設計の洗い出し
- **writing-plans** - 実装計画の作成
- **subagent-driven-development** - サブエージェント駆動開発
- **test-driven-development** - RED-GREEN-REFACTOR
- **requesting-code-review** - コードレビュー依頼

## ToDo アプリ

`todo/index.html` をブラウザで開いて使用。localStorage でデータを永続化。

**機能:** タスク追加・完了・削除、フィルタ（すべて/未完了/完了）、タスク編集、期限日、優先度（高/中/低）

## Beard Guard

`beard-guard/index.html` をブラウザで開いて使用。カメラで手が顔に近いことを検知し、アラームで警告。MediaPipe 使用。**HTTPS または localhost** で動作（`python -m http.server` 等で配信）。

## 参考

- [Superpowers GitHub](https://github.com/obra/superpowers)
- [Superpowers Marketplace](https://github.com/obra/superpowers-marketplace)
- [公式ブログ](https://blog.fsck.com/2025/10/09/superpowers/)
