# 外出先リモート開発環境 設計書

**作成日:** 2025-03-17  
**ステータス:** 承認済み  
**GitHub プロジェクト:** [外出先リモート開発環境](https://github.com/users/KosukeHirai/projects/4)

---

## 1. 目的・要件

### 1.1 ユーザー要望

- 外出先（カフェ、コワーキング、出張先、企業オフィス）からも開発作業を継続したい
- 自宅の Mac Mini に SSH で接続し、Claude Code、OpenClaw などの開発ツールを利用する
- Mac Mini は自宅で直接クライアントとして使うこともある（デュアルユース）

### 1.2 成功基準

- 企業ネットワーク・公衆 Wi-Fi など制約のある環境からも接続可能
- セキュアで、侵入リスクを最小化した構成
- 開発体験の劣化を最小限に抑える
- 段階的に導入・拡張できる

### 1.3 確定した前提

| 項目 | 決定値 |
|------|--------|
| 接続元 | Windows Laptop（WSL 経由で SSH） |
| 接続先 | Mac Mini M4 Pro / 24GB / 512GB |
| 接続方式 | Tailscale（主） + Cloudflare Tunnel（フォールバック） |
| IDE | VS Code（Remote-SSH） |
| OpenClaw | Docker コンテナで隔離実行 |
| Mac Mini の役割 | サーバ（Docker 基盤の上に OpenClaw） |
---

## 2. アーキテクチャ

### 2.1 全体構成

```
Mac Mini（サーバ）
  └─ Docker
       └─ OpenClaw（コンテナ）
       └─ 開発環境（必要に応じてコンテナ化）

接続経路:
  外出先: Windows Laptop → WSL → Tailscale/Cloudflare → SSH → Mac Mini
  自宅:   ユーザー → 直接操作 or SSH → Mac Mini
```

### 2.2 構成図

```mermaid
flowchart TB
    subgraph "外出先"
        WinLaptop["Windows Laptop"]
        WSL["WSL"]
        WinLaptop --> WSL
        WSL -->|"SSH"| Tunnel["Tailscale / Cloudflare"]
    end

    subgraph "自宅"
        UserHome["ユーザー"]
        UserHome -->|"直接操作 or SSH"| MacMini
    end

    subgraph "Mac Mini サーバ"
        Docker["Docker"]
        OpenClaw["OpenClaw"]
        DevEnv["開発環境"]
        Docker --> OpenClaw
        Docker --> DevEnv
    end

    Tunnel -->|"リモート接続"| MacMini
```

### 2.3 レイヤー構成

| レイヤー | 役割 |
|----------|------|
| Mac Mini | サーバホスト（常時稼働想定） |
| Docker | コンテナ基盤 |
| OpenClaw | Docker コンテナ上で隔離実行 |
| 開発環境 | プロジェクト・ツール類 |

---

## 3. 接続層

### 3.1 接続方式 C（Tailscale + Cloudflare フォールバック）

| 状況 | 使用する接続 |
|------|--------------|
| カフェ・コワーキング・自宅外の個人ネットワーク | Tailscale（低遅延、メッシュ VPN） |
| 企業ネットワークで Tailscale がブロックされる場合 | Cloudflare Tunnel（TCP 443） |

### 3.2 Tailscale

- 穴あけ不要、NAT 越え
- ポート 443（UDP）経由
- 企業ネットワークで UDP がブロックされている場合は Cloudflare に切り替え

### 3.3 Cloudflare Tunnel（フォールバック）

- `cloudflared` を Mac Mini にインストール
- SSH を TCP トンネル化、443 経由で接続
- Tailscale が使えない環境用

### 3.4 Windows + WSL の接続フロー

1. Windows に Tailscale ネイティブ版をインストール
2. WSL から Tailscale ネットワークを利用（Windows の Tailscale がブリッジ）
3. WSL 内の `ssh` で Mac Mini に接続
4. VS Code（Windows 版）の Remote-SSH で WSL の SSH を利用可能

---

## 4. 開発ワークフロー

### 4.1 ツール構成

| ツール | 役割 | 実行場所 |
|--------|------|----------|
| VS Code | 編集・ナビゲーション・デバッグ | Laptop（Remote-SSH で Mac Mini のファイルを開く） |
| OpenClaw | AI アシスタント | Mac Mini 上の Docker コンテナ |
| Claude Code | ターミナルでの自律作業 | Mac Mini 上のターミナル（必要時） |

### 4.2 利用フロー

1. Laptop で Tailscale 起動（または Cloudflare 経由で接続）
2. WSL から `ssh macmini` で接続
3. VS Code の Remote-SSH で Mac Mini のプロジェクトフォルダを開く
4. ターミナルで OpenClaw / Claude Code を実行

---

## 5. OpenClaw（Docker 隔離）

### 5.1 方針

- OpenClaw は Docker コンテナで実行
- ホストとの隔離、リソース制限、再現性を確保

### 5.2 要件

- Docker Desktop（Mac Mini）
- `docker-setup.sh` または公式イメージ `ghcr.io/openclaw/openclaw:latest`
- メモリ制限: `mem_limit: 2g` 以上推奨
- `restart: unless-stopped` で常時稼働

### 5.3 API キー管理

- 環境変数または `.env`（Git にコミットしない）
- プロジェクト直下に平文で置かない
- `chmod 600` で権限制限

---

## 6. セキュリティ

### 6.1 必須対策

| 項目 | 対策 |
|------|------|
| 認証 | SSH 鍵認証のみ（パスワード無効化） |
| 鍵管理 | ed25519、パスフレーズ付き、`ForwardAgent no` を明示 |
| ファイアウォール | pf で Tailscale インターフェース経由のみ SSH 許可 |
| 侵入検知 | sshguard（macOS では fail2ban より sshguard を推奨） |
| Tailscale | ACL で Laptop と Mac Mini のみ相互通信許可、2FA 有効化 |

### 6.2 紛失時手順

- Tailscale Admin から Laptop を削除
- Mac Mini の `authorized_keys` から該当公開鍵を削除
- 予備の接続経路（自宅の別デバイス）を確保しておく

### 6.3 企業ネットワーク利用時

- 社内ポリシーでリモート接続が許可されているか事前確認
- Tailscale の UDP 443 が通るか事前に確認
- 通らない場合は Cloudflare Tunnel に切り替え

---

## 7. 運用・可用性

### 7.1 Mac Mini

- スリープ無効化（常時稼働想定）
- FileVault でディスク暗号化
- Time Machine 等でバックアップ

### 7.2 障害時

- 停電: UPS 検討
- Tailscale 切断: 自動再接続、Cloudflare にフォールバック
- ネットワーク障害: 自宅回線再起動（リモートからは困難なため、スマートプラグ等を検討）

---

## 8. 実装フェーズ（概要）

| フェーズ | 内容 | 目安 |
|----------|------|------|
| 1 | Tailscale + SSH 接続確認、鍵認証 | 1〜2 日 |
| 2 | Cloudflare Tunnel フォールバック構築 | 半日 |
| 3 | VS Code Remote-SSH、Docker、OpenClaw | 1 日 |
| 4 | セキュリティ強化（pf、sshguard、ACL） | 半日 |
| 5 | 運用・可用性（スリープ、監視、紛失時手順） | 任意 |

---

## 9. 参照

- 初版アーキテクチャ: [docs/architecture/2025-03-17-remote-dev-environment-design.md](../architecture/2025-03-17-remote-dev-environment-design.md)
- セキュリティレビュー: security-reviewer エージェントによる指摘を反映
