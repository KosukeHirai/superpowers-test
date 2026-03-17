# 一人社長向け情報管理環境 実装プラン

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 一人社長が Notion / Obsidian / Git のハイブリッド構成で情報を管理できる環境を段階的に構築する。

**Architecture:** Phase 1 で Git を整理し、Phase 2 で Notion、Phase 3 で Obsidian をセットアップ。Phase 4 で Notion エクスポート・経営ダッシュボード等を補強し、Phase 5 で運用ルールを固定する。

**Tech Stack:** Git, Notion, Obsidian, Markdown, CSV

**設計書:** [docs/plans/2025-03-17-solo-ceo-info-management-design.md](2025-03-17-solo-ceo-info-management-design.md)

---

## 前提

- 一人社長（予定）が対象
- Windows Laptop と Mac Mini（自宅）の両方で利用
- 設計書の承認済み、CEO レビュー反映済み

---

## フェーズ 1: Git の整理・運用確認

### Task 1: docs ディレクトリ構成の確認と整理

**対象:** 既存リポジトリ

**Step 1: 現在の docs 構成を確認**

```bash
find docs -type f -name "*.md" | head -30
```

**Step 2: 設計書に記載の構成と整合しているか確認**

- `docs/plans/` … 設計書・実装プラン
- `docs/architecture/` … アーキテクチャ
- 必要に応じて README やインデックスを追加

**Step 3: Notion バックアップ用ディレクトリを作成**

```bash
mkdir -p docs/backups/notion
echo "# Notion エクスポートの格納先" > docs/backups/notion/README.md
```

**検証:** `docs/backups/notion/` が存在し、README が配置されていること

---

### Task 2: .gitignore に Notion エクスポートの除外ルールを確認

**Files:**
- Modify: `.gitignore`（存在する場合）

**Step 1: .gitignore の内容を確認**

- Notion エクスポートは Git に含めるため、特に除外しない
- 機密情報を含む場合は `docs/backups/notion/*-private/` などを除外するルールを検討

**Step 2: 必要に応じて .gitignore を更新**

（機密除外が必要な場合のみ）

**検証:** `.gitignore` が意図通りに設定されていること

---

### Task 3: Git ワークフローの確認

**対象:** 既存の git-workflow、PR 運用

**Step 1: 設計書・プランのコミットルールを確認**

- `docs/plans/` への変更は feature ブランチで PR 経由
- コミットメッセージは `docs: 〜` の形式

**検証:** 既存の git-workflow に従ってコミットできること

---

## フェーズ 2: Notion のセットアップ

### Task 4: Notion ワークスペースの作成

**対象:** Notion（手動）

**Step 1: Notion アカウントでワークスペースを作成**

- https://notion.so でログイン
- 新規ワークスペースを作成（例: 「一人社長 情報管理」）

**Step 2: トップページの構成を決める**

- サイドバーに「タスク」「ロードマップ」「経営」「情報マップ」などのセクションを用意

**検証:** ワークスペースにアクセスでき、ページを作成できること

---

### Task 5: Notion に情報マップページを作成

**対象:** Notion（手動）

**Step 1: 情報マップページを作成**

- ページ名: 「情報マップ」
- 内容: 設計書の「2. 全体構成とツールの役割分担」「5. 運用ルール・境界線」を要約して記載
- 記載項目:
  - Git / Notion / Obsidian の役割
  - 境界のルール（何をどこに置くか）
  - 参照関係
  - 運用ルール（使うタイミング）

**Step 2: トップページからリンク**

- ダッシュボードまたはサイドバーから「情報マップ」にアクセスできるようにする

**検証:** 情報マップを開き、境界と運用ルールが一目で分かること

---

### Task 6: Notion にタスク・ロードマップの DB を作成

**対象:** Notion（手動）

**Step 1: タスク用の DB を作成**

- データベース（テーブル or カンバン）を作成
- プロパティ例: タスク名、ステータス、優先度、期限、プロジェクト

**Step 2: ロードマップ用の DB またはページを作成**

- 四半期・月単位のロードマップを管理
- 設計書のリンク、Notion ページへのリンクを貼れるようにする

**検証:** タスクを追加・更新でき、ロードマップを参照できること

---

## フェーズ 3: Obsidian のセットアップ

### Task 7: Obsidian 用の Git リポジトリまたはフォルダを準備

**対象:** ローカル環境

**Step 1: 保管場所を決める**

- **A)** 既存リポジトリ内: `docs/obsidian-vault/` など
- **B)** 専用リポジトリ: `knowledge-vault` を新規作成

**Step 2: ディレクトリを作成**

```bash
# 既存リポジトリ内の場合
mkdir -p docs/obsidian-vault
# または専用リポジトリの場合
mkdir -p ~/knowledge-vault && cd ~/knowledge-vault && git init
```

**Step 3: .gitignore を設定（Obsidian 用）**

```
# Obsidian デバイス固有
.obsidian/workspace.json
.obsidian/workspace-mobile.json
.trash/
```

**検証:** ディレクトリが存在し、.gitignore が設定されていること

---

### Task 8: Obsidian に意思決定テンプレートを作成

**Files:**
- Create: `docs/obsidian-vault/Templates/意思決定.md`（または専用リポジトリ内）

**Step 1: テンプレートファイルを作成**

```markdown
# 意思決定: {{タイトル}}

## 背景
- なぜこの判断が必要か
- きっかけ・トリガー

## 選択肢
1. 
2. 
3. 

## 選んだ選択肢と理由
- 選択: 
- 理由: 

## リスク・懸念
- 

## 日付
{{date}}
```

**Step 2: Obsidian のテンプレートプラグインで登録（任意）**

- 設定 → コアプラグイン → テンプレート を有効化
- テンプレートフォルダを `Templates` に設定

**検証:** テンプレートを開き、意思決定を記録する項目が揃っていること

---

### Task 9: Obsidian で vault を開いて動作確認

**対象:** Obsidian アプリ

**Step 1: Obsidian をインストール（未導入の場合）**

- https://obsidian.md からダウンロード

**Step 2: vault を開く**

- File → Open folder → Task 7 で作成したディレクトリを選択

**Step 3: テンプレートを使ってノートを 1 件作成**

- 新規ノート作成 → テンプレートを挿入 → サンプル記入

**検証:** Obsidian で vault を開け、ノートを作成・保存できること

---

## フェーズ 4: 補強（Notion エクスポート・経営ダッシュボード）

### Task 10: Notion の手動エクスポート手順を確立

**対象:** Notion、Git

**Step 1: Notion のエクスポート手順を確認**

- 設定 → エクスポート → Markdown & CSV を選択
- エクスポート先を `docs/backups/notion/` に指定

**Step 2: 手順書を作成**

**Files:**
- Create: `docs/runbooks/2025-03-17-notion-export-procedure.md`

```markdown
# Notion 定期エクスポート手順

## 頻度
週次（日曜夜）または月次（月末）

## 手順
1. Notion で 設定 → エクスポート
2. 形式: Markdown & CSV
3. 保存先: docs/backups/notion/YYYY-MM-DD/
4. git add, commit, push
```

**検証:** 手順書に従ってエクスポートを 1 回実行し、Git にコミットできること

---

### Task 11: Notion に経営ダッシュボードを作成

**対象:** Notion（手動）

**Step 1: 経営ダッシュボード用の DB を作成**

- ページ名: 「経営ダッシュボード」
- KPI 用の DB: 指標名、値、単位、更新日
- 財務サマリ用の DB: 項目、金額、期間

**Step 2: 月次更新のリマインダーを設定（任意）**

- Notion のリマインダーまたはカレンダーで月末に更新を促す

**検証:** 経営ダッシュボードに KPI・財務サマリを入力できること

---

## フェーズ 5: 運用ルール・定期レビュー

### Task 12: 運用ルールをドキュメント化

**Files:**
- Create: `docs/plans/2025-03-17-solo-ceo-info-management-runbook.md`

**Step 1: 運用ルールを記載**

- 使うタイミング（日々 Notion、コミット時 Git、深く考える時 Obsidian）
- 定期エクスポートの頻度と担当
- 月次・四半期レビューの内容

**Step 2: Notion の情報マップとリンク**

- 運用ルールの要約を Notion の情報マップに追記

**検証:** 運用ルールを読み、第三者が実行できるか確認

---

### Task 13: 初回の定期エクスポートを実行

**対象:** Notion、Git

**Step 1: Task 10 の手順に従って Notion をエクスポート**

**Step 2: Git にコミット**

```bash
git add docs/backups/notion/
git commit -m "docs: Notion 初回エクスポート"
git push
```

**検証:** `docs/backups/notion/` にエクスポート結果が格納され、コミットされていること

---

## フェーズ別検証条件まとめ

| フェーズ | 検証条件 |
|----------|----------|
| Phase 1 | docs/backups/notion/ が存在し、Git ワークフローが確認できたこと |
| Phase 2 | Notion に情報マップ・タスク・ロードマップが作成され、アクセスできること |
| Phase 3 | Obsidian で vault を開け、意思決定テンプレートが使えること |
| Phase 4 | Notion エクスポート手順が確立し、経営ダッシュボードが作成されていること |
| Phase 5 | 運用ルールがドキュメント化され、初回エクスポートが完了していること |

---

## 実行オプション

プランは `docs/plans/2025-03-17-solo-ceo-info-management-plan.md` に保存しました。

**実行方法の選択肢:**

1. **Subagent-Driven（このセッション内）** — タスクごとにサブエージェントを起動し、タスク間でレビューしながら進める
2. **並行セッション（別セッション）** — 新しいセッションで executing-plans を使い、チェックポイントごとにバッチ実行

どちらで進めますか？
