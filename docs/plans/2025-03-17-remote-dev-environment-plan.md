# 外出先リモート開発環境 実装プラン

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Windows Laptop（外出先）から Tailscale/Cloudflare 経由で自宅 Mac Mini に SSH 接続し、VS Code Remote-SSH と Docker 上の OpenClaw で開発できる環境を構築する。

**Architecture:** Mac Mini をサーバ化し、Docker 上で OpenClaw を隔離実行。接続は Tailscale を主とし、企業ネットワークでブロックされる場合は Cloudflare Tunnel にフォールバック。

**Tech Stack:** Tailscale, Cloudflare Tunnel (cloudflared), SSH, VS Code Remote-SSH, Docker, OpenClaw

**設計書:** [docs/plans/2025-03-17-remote-dev-environment-design.md](2025-03-17-remote-dev-environment-design.md)

---

## 前提

- Mac Mini M4 Pro 24GB 512GB（自宅）
- Windows Laptop + WSL（外出先）
- 設計書の承認済み

---

## フェーズ 1: Mac Mini 基本セットアップ

### Task 1:  Mac Mini に Tailscale をインストール

**対象:** Mac Mini（自宅で直接操作）

**Step 1: Tailscale をダウンロード・インストール**

- https://tailscale.com/download/ から macOS 用をダウンロード
- または `brew install --cask tailscale`

**Step 2: Tailscale を起動して認証**

```bash
# アプリケーションから Tailscale を起動、または
sudo tailscale up
```

- 表示される URL でブラウザ認証
- 同じ Tailscale アカウントを使用

**Step 3: Tailscale の IP を確認**

```bash
tailscale status
```

- Mac Mini の Tailscale IP（100.x.x.x）をメモ

**検証:** `tailscale status` で Mac Mini がオンライン表示されること

---

### Task 2: Mac Mini に SSH 鍵認証を設定

**対象:** Mac Mini、Windows Laptop（WSL）

**Step 1: Laptop（WSL）で SSH 鍵を生成**

```bash
# WSL 内で実行
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_macmini -C "macmini-remote"
```

- パスフレーズを設定
- 秘密鍵は Laptop にのみ保持

**Step 2: 公開鍵を Mac Mini に登録**

```bash
# 公開鍵を表示してコピー
cat ~/.ssh/id_ed25519_macmini.pub

# Mac Mini で（直接操作または既存 SSH で）
mkdir -p ~/.ssh
echo "公開鍵の内容" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

**Step 3: Mac Mini の sshd でパスワード認証を無効化**

```bash
# Mac Mini で
sudo nano /etc/ssh/sshd_config
# PasswordAuthentication no に設定
# 変更後: sudo launchctl unload /Library/LaunchDaemons/ssh.plist && sudo launchctl load -w /Library/LaunchDaemons/ssh.plist
```

**検証:** Laptop の WSL から `ssh -i ~/.ssh/id_ed25519_macmini user@<macmini-tailscale-ip>` で接続できること

---

### Task 3: Laptop（Windows）に Tailscale をインストール

**対象:** Windows Laptop

**Step 1: Tailscale for Windows をインストール**

- https://tailscale.com/download/ から Windows 用をダウンロード
- インストール後、同じアカウントで認証

**Step 2: WSL から Tailscale ネットワークを利用できるか確認**

- Windows の Tailscale が有効なら、WSL から Tailscale ネットワーク経由で通信可能
- `ping <macmini-tailscale-ip>` で疎通確認

**検証:** WSL から Mac Mini の Tailscale IP に ping が通ること

---

### Task 4: WSL の SSH 設定を追加

**対象:** Windows Laptop（WSL）

**Files:**
- Modify: `~/.ssh/config` (WSL のホーム)

**Step 1: SSH config に Mac Mini エントリを追加**

```ssh-config
Host macmini
    HostName 100.x.x.x
    User <your-username>
    IdentityFile ~/.ssh/id_ed25519_macmini
    ForwardAgent no
    ServerAliveInterval 60
    ServerAliveCountMax 3
    Compression yes
```

- `100.x.x.x` は Mac Mini の Tailscale IP に置換
- `ForwardAgent no` は必須（セキュリティ）

**Step 2: 接続テスト**

```bash
ssh macmini
```

**検証:** `ssh macmini` でパスワードなしで接続できること

---

## フェーズ 2: Cloudflare Tunnel フォールバック

### Task 5: Mac Mini に cloudflared をインストール

**対象:** Mac Mini

**Step 1: cloudflared をインストール**

```bash
brew install cloudflare/cloudflare/cloudflared
```

**Step 2: Cloudflare アカウントでトンネルを作成**

- https://one.dash.cloudflare.com/ で Zero Trust 設定
- Access → Tunnels → Create a tunnel
- トンネル名を設定し、connector をダウンロード（またはトークン取得）

**Step 3: SSH 用の Public Hostname を設定**

- トンネル設定で Public Hostname を追加
- Subdomain: `ssh-<yourname>` など
- Service: SSH, localhost:22

**検証:** 外部から `ssh user@ssh-<yourname>.<domain>` で接続できること（Tailscale が使えない環境からテスト）

---

## フェーズ 3: 開発環境整備

### Task 6: Mac Mini に Docker Desktop をインストール

**対象:** Mac Mini

**Step 1: Docker Desktop for Mac をインストール**

- https://www.docker.com/products/docker-desktop/
- Apple Silicon 用を選択

**Step 2: リソース設定**

- Settings → Resources でメモリ 4GB 以上を割り当て

**検証:** `docker run hello-world` が成功すること

---

### Task 7: Mac Mini に OpenClaw を Docker でセットアップ

**対象:** Mac Mini

**Step 1: OpenClaw リポジトリをクローン**

```bash
cd ~
git clone https://github.com/openclaw/openclaw.git
cd openclaw
```

**Step 2: Docker セットアップを実行**

```bash
export OPENCLAW_IMAGE="ghcr.io/openclaw/openclaw:latest"
./docker-setup.sh
```

- プロンプトに従って設定
- API キーは環境変数または `.env` で設定（Git にコミットしない）

**Step 3: OpenClaw の起動確認**

- ゲートウェイが `http://127.0.0.1:18789/` で起動することを確認

**検証:** OpenClaw の Web UI にアクセスできること

---

### Task 8: VS Code に Remote-SSH をセットアップ

**対象:** Windows Laptop

**Step 1: VS Code に Remote-SSH 拡張をインストール**

- VS Code の Extensions で "Remote - SSH" を検索してインストール

**Step 2: WSL の SSH を VS Code から利用**

- VS Code の設定で、Remote-SSH が WSL の `~/.ssh/config` を参照するように設定
- または、VS Code を WSL 内で起動（`code .`）し、その状態で Remote-SSH を使用

**Step 3: Mac Mini に接続**

- Command Palette → "Remote-SSH: Connect to Host" → macmini を選択
- Mac Mini のプロジェクトフォルダを開く

**検証:** VS Code で Mac Mini のファイルを編集できること

---

## フェーズ 4: セキュリティ強化

### Task 9: Mac Mini の pf で Tailscale 経由のみ SSH 許可

**対象:** Mac Mini

**Step 1: pf ルールを確認・作成**

- Tailscale インターフェース（tailscale0）経由のみ SSH を許可
- 詳細は設計書のセキュリティセクションを参照

**注意:** 誤設定で SSH 接続できなくなる可能性があるため、コンソールまたは別セッションを確保してから実施

**検証:** Tailscale 経由では接続でき、Tailscale 外からは接続できないこと

---

### Task 10: sshguard をインストール（ブルートフォース対策）

**対象:** Mac Mini

**Step 1: sshguard をインストール**

```bash
brew install sshguard
```

**Step 2: launchd で常時起動**

- Homebrew の sshguard の指示に従い、launchd に登録

**検証:** 連続した失敗ログイン試行でブロックされること（テスト環境で確認）

---

### Task 11: Tailscale ACL を設定

**対象:** Tailscale Admin Console

**Step 1: ACL で Laptop と Mac Mini のみ相互通信許可**

- https://login.tailscale.com/admin/acls で ACL を編集
- 開発用 Laptop と Mac Mini にタグを付与し、相互通信のみ許可
- 他デバイスは Mac Mini へのアクセスを拒否

**検証:** 許可したデバイスからのみ Mac Mini に接続できること

---

## フェーズ 5: 運用・ドキュメント

### Task 12: 紛失時手順書を作成

**Files:**
- Create: `docs/runbooks/2025-03-17-laptop-lost-procedure.md`

**Step 1: 手順書を作成**

- Tailscale から Laptop を削除する手順
- Mac Mini の `authorized_keys` から公開鍵を削除する手順
- パスワード変更の手順
- 予備接続経路（自宅の別デバイス）の確認方法

**検証:** 手順書を読み、第三者が実行できるか確認

---

### Task 13: Mac Mini のスリープ無効化

**対象:** Mac Mini

**Step 1: システム設定でスリープを無効化**

- システム設定 → ロック画面（または省エネルギー）→ スリープを「しない」に設定

**検証:** 一定時間放置しても Mac Mini がスリープしないこと

---

## 実行オプション

プランは `docs/plans/2025-03-17-remote-dev-environment-plan.md` に保存しました。

**実行方法の選択肢:**

1. **Subagent-Driven（このセッション内）** — タスクごとにサブエージェントを起動し、タスク間でレビューしながら進める
2. **並行セッション（別セッション）** — 新しいセッションで executing-plans を使い、チェックポイントごとにバッチ実行

どちらで進めますか？
