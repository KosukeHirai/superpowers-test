# リモート開発環境アーキテクチャ設計

**作成日:** 2025-03-17  
**対象:** 外出先 Laptop → 自宅 Mac Mini への SSH アクセスによる開発継続  
**前提:** Claude Code、Openclaw などの開発ツールを Mac Mini 上で利用

---

## 1. 目的・要件

### ユーザー要望
- 外出先（カフェ、コワーキング、出張先など）からも開発作業を継続したい
- 自宅の Mac Mini に SSH で接続し、Claude Code、Openclaw などの開発ツールを利用する

### 成功基準
- 企業ネットワーク・公衆 Wi-Fi など制約のある環境からも接続可能
- セキュアで、侵入リスクを最小化した構成
- 開発体験の劣化を最小限に抑える（遅延・帯域の影響軽減）
- 段階的に導入・拡張できる

---

## 2. アーキテクチャ概要

### 2.1 全体構成図

```mermaid
flowchart TB
    subgraph "外出先"
        Laptop["Laptop<br/>（外出先）"]
        Laptop -->|"Tailscale / VPN"| Internet["インターネット"]
    end

    subgraph "自宅ネットワーク"
        subgraph "Mac Mini"
            SSH["SSH Server"]
            DevTools["Claude Code<br/>Openclaw<br/>IDE"]
            SSH --> DevTools
        end
        Router["ルーター"]
        Internet -->|"443/Tailscale"| Router
        Router --> MacMini["Mac Mini"]
    end

    subgraph "セキュリティ層"
        FW["ファイアウォール"]
        Auth["鍵認証"]
        FW --> Auth
    end
```

### 2.2 接続フロー

```mermaid
sequenceDiagram
    participant Laptop as Laptop（外出先）
    participant Tailscale as Tailscale ネットワーク
    participant MacMini as Mac Mini（自宅）

    Laptop->>Tailscale: tailscale up
    Tailscale->>MacMini: メッシュ VPN（暗号化）
    Laptop->>MacMini: ssh user@macmini-tailscale-ip
    MacMini->>Laptop: シェル接続
    Laptop->>MacMini: VS Code Remote / tmux / IDE
```

---

## 3. ネットワーク・接続

### 3.1 接続方式の比較

| 方式 | メリット | デメリット | 企業ネットワーク対応 |
|------|----------|------------|----------------------|
| **Tailscale** | 穴あけ不要、NAT 越え、ポート 443 のみ、無料枠あり | サードパーティ経由 | ◎ 443 が通れば OK |
| **Cloudflare Tunnel** | 穴あけ不要、無料 | 設定がやや複雑、Cloudflare 経由 | ◎ 443 が通れば OK |
| **WireGuard** | 軽量、高速、自己完結 | 自宅ルーターにポート開放が必要 | △ 企業 FW でブロックされる可能性 |
| **SSH ポートフォワード** | シンプル | 自宅ルーターに 22 番ポート開放が必要 | △ 企業 FW でブロックされる可能性 |
| **ngrok** | 穴あけ不要、即時利用 | 有料、サードパーティ経由 | ◎ 443 が通れば OK |

### 3.2 推奨: Tailscale

**理由:**
1. **穴あけ不要** — 自宅ルーターのポート開放が不要
2. **ポート 443** — 企業ネットワーク・公衆 Wi-Fi でブロックされにくい
3. **メッシュ VPN** — 端末間が直接暗号化通信、経由サーバーを経由しない
4. **無料枠** — 個人利用なら 100 デバイスまで無料
5. **設定が簡単** — Mac Mini と Laptop にインストールして認証するだけ

### 3.3 代替: Cloudflare Tunnel

Tailscale が使えない場合の代替案:

- **cloudflared** を Mac Mini にインストール
- `cloudflared tunnel` で SSH を TCP トンネル化
- 443 経由で接続可能

### 3.4 セキュリティ

| 項目 | 対策 |
|------|------|
| **認証** | SSH 鍵認証のみ（パスワード認証禁止） |
| **鍵管理** | ed25519 鍵、パスフレーズ付き、秘密鍵は Laptop にのみ保持 |
| **ファイアウォール** | Mac Mini の pf で Tailscale インターフェース以外は SSH 拒否 |
| **侵入検知** | fail2ban または sshguard でブルートフォース対策 |
| **2FA** | Tailscale の MagicDNS は任意だが、Tailscale アカウントに 2FA 推奨 |

---

## 4. 開発体験

### 4.1 接続後のワークフロー比較

| 方式 | メリット | デメリット | 推奨度 |
|------|----------|------------|--------|
| **VS Code Remote SSH** | 統合 IDE、拡張機能がリモートで動く、ターミナル統合 | 若干遅延、設定が必要 | ◎ |
| **JetBrains Gateway** | IntelliJ、PyCharm 等のフル機能 | リソース消費大、有料 | ○ |
| **tmux + SSH** | 軽量、切断してもセッション維持 | IDE 機能なし | △ 補助的 |
| **Mosh** | 高遅延耐性、ローミング | 設定がやや複雑 | ○ 高遅延時 |

### 4.2 推奨ワークフロー

```
1. Laptop で Tailscale 接続
2. ssh user@macmini で接続
3. VS Code の Remote-SSH で Mac Mini フォルダを開く
4. ターミナルは VS Code 内蔵または iTerm2 で SSH
5. Claude Code / Openclaw は Mac Mini 上で実行（VS Code 拡張 or ターミナル）
```

### 4.3 Claude Code / Openclaw の利用

| ツール | 利用方法 | 注意点 |
|--------|----------|--------|
| **Claude Code** | Mac Mini 上で Cursor を起動し、Remote SSH で接続した Laptop から操作 | Cursor は Remote SSH 対応。リモート側で Cursor サーバーが動く |
| **Openclaw** | Mac Mini 上で Openclaw を起動、ターミナル経由で操作 | 遅延がある場合は CLI 中心の利用を推奨 |

**ポイント:**
- Laptop 側は「表示・入力」のみ、Mac Mini 側で「計算・実行」が行われる
- 遅延は主にキー入力・表示更新に影響。AI の応答待ちは Mac Mini 側で完結するため影響小

### 4.4 遅延・帯域の軽減策

| 対策 | 説明 |
|------|------|
| **Tailscale** | メッシュ VPN で経路最適化、UDP ベースで効率的 |
| **Mosh** | 高遅延耐性、ローミング対応。SSH の代替として使う |
| **圧縮** | `ssh -C` で有効化。テキストの転送には有効 |
| **ローカル編集** | 大容量ファイルは rsync で同期し、ローカルで編集してから push |
| **tmux** | 切断後もセッション維持、再接続で即復帰 |

---

## 5. 運用・可用性

### 5.1 Mac Mini の常時起動・スリープ対策

| 項目 | 対策 |
|------|------|
| **スリープ無効化** | システム設定 → 省エネルギー → スリープを「しない」に設定 |
| **ディスプレイ** | ディスプレイのみスリープ可（省電力） |
| **caffeinate** | 必要に応じて `caffeinate -s` でスリープ防止 |
| **Wake-on-LAN** | ルーターから WOL で起動可能にしておく（オプション） |

### 5.2 停電・ネットワーク障害時の対応

| 事象 | 対策 |
|------|------|
| **停電** | UPS（無停電電源装置）を推奨。Mac Mini は消費電力が低いため小型 UPS で十分 |
| **ネットワーク障害** | 自宅回線の再起動で復旧。リモートからは再起動できないため、事前にスマートプラグ等で電源制御を検討 |
| **Tailscale 切断** | Tailscale は自動再接続。Mac Mini 側の Tailscale が起動していれば再接続可能 |

### 5.3 モニタリング・アラート

| 項目 | 対策 |
|------|------|
| **稼働確認** | 定期的に `ping` や `ssh` で疎通確認。cron でスクリプト実行 |
| **アラート** | 疎通失敗時に Slack / メール / Pushover 等で通知 |
| **健康チェック** | 簡易 HTTP サーバーを Mac Mini で起動し、外部からヘルスチェック（オプション） |

---

## 6. 代替・補完案

### 6.1 クラウド vs 自宅 Mac Mini 比較

| 観点 | 自宅 Mac Mini + Tailscale | GitHub Codespaces | AWS EC2 / GCP VM |
|------|---------------------------|-------------------|------------------|
| **コスト** | 電気代のみ（既存資産） | 従量課金（無料枠あり） | 従量課金 |
| **セットアップ** | 初回設定必要 | 即時利用 | 初回設定必要 |
| **カスタマイズ** | 自由 | 制限あり | 自由 |
| **データ** | 自宅に保持 | クラウド | クラウド |
| **Latency** | 自宅回線次第 | クラウドリージョン次第 | クラウドリージョン次第 |
| **Claude Code** | 利用可能 | 利用可能 | 利用可能 |

### 6.2 推奨方針

- **メイン:** 自宅 Mac Mini + Tailscale — 既存資産の活用、データのローカル保持、コスト最小
- **補完:** 自宅が使えない場合（停電、外出長期化など）は GitHub Codespaces や Cloud VM をフォールバックとして検討

---

## 7. 実装ステップ

### フェーズ 1: 基本接続（1〜2 日）

1. 自宅 Mac Mini に Tailscale をインストール
2. Laptop に Tailscale をインストール
3. 同じ Tailscale アカウントで両方認証
4. `ssh user@macmini` で接続確認
5. SSH 鍵認証のみに設定（パスワード無効化）

### フェーズ 2: 開発環境整備（1 日）

1. VS Code に Remote-SSH 拡張をインストール
2. `~/.ssh/config` に Mac Mini のエントリを追加
3. Remote で Mac Mini のプロジェクトフォルダを開く
4. Claude Code / Openclaw を Mac Mini 上でセットアップ

### フェーズ 3: セキュリティ強化（半日）

1. Mac Mini の `pf` で Tailscale 以外の SSH を拒否
2. fail2ban または sshguard を導入
3. 定期的な `sudo softwareupdate` で macOS を最新に保つ

### フェーズ 4: 運用・可用性（任意）

1. スリープ無効化の確認
2. UPS の導入検討
3. 疎通監視スクリプト + アラートの設定

---

## 8. セキュリティチェックリスト

### 接続前

- [ ] SSH 鍵認証（ed25519）を設定済み
- [ ] パスワード認証を無効化（`PasswordAuthentication no`）
- [ ] Tailscale アカウントに 2FA を有効化
- [ ] 秘密鍵にパスフレーズを設定
- [ ] 秘密鍵を Laptop 以外にコピーしていない

### ネットワーク

- [ ] SSH は Tailscale インターフェース経由のみ（ポート 22 を WAN に公開しない）
- [ ] Tailscale の ACL で必要最小限のデバイス間のみ通信許可
- [ ] ファイアウォール（pf）で Tailscale 以外を拒否

### 運用

- [ ] macOS の自動アップデートを有効化
- [ ] 定期的なセキュリティアップデートの実施
- [ ] 不要なサービス・ポートを無効化
- [ ] ログ監視（`/var/log/`）の定期確認

### データ

- [ ] 機密データは Mac Mini のディスク暗号化（FileVault）で保護
- [ ] バックアップは Time Machine 等で実施
- [ ] リモート接続時は VPN 経由のみ（Tailscale がこれを担当）

---

## 9. 参考: SSH 設定例

```ssh-config
# ~/.ssh/config

Host macmini
    HostName 100.x.x.x
    User your-username
    IdentityFile ~/.ssh/id_ed25519_macmini
    ServerAliveInterval 60
    ServerAliveCountMax 3
    Compression yes
```

---

## 10. まとめ

| 項目 | 推奨 |
|------|------|
| **接続方式** | Tailscale（穴あけ不要、443 経由、企業ネットワーク対応） |
| **開発ワークフロー** | VS Code Remote-SSH + ターミナル |
| **Claude Code / Openclaw** | Mac Mini 上で実行、Laptop から Remote で操作 |
| **セキュリティ** | 鍵認証のみ、Tailscale 経由のみ、fail2ban |
| **運用** | スリープ無効化、UPS 検討、疎通監視（任意） |

この構成により、外出先からでもセキュアに開発を継続できる環境を構築できる。
