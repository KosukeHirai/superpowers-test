# BeardGuard: バックグラウンド監視とWindows自動起動

## 概要

BeardGuardアプリに以下2つの機能を追加する：
1. バックグラウンド監視：ウィンドウ最小化や他アプリの裏でも監視継続
2. Windows自動起動：Windows起動時に自動的にBeardGuardを起動

## 要件

### 機能1: バックグラウンド監視

**必須要件:**
- ウィンドウを最小化しても監視継続（タスクバーにアイコンあり）
- 他のアプリの裏側（別タブやウィンドウの裏）でも監視継続
- アラームが鳴ったらウィンドウを自動で前面に**表示しない**（音のみ）

**非機能要件:**
- CPU使用率が極端に上がらない（現状の16%程度を維持）
- 既存の検知精度を維持

### 機能2: Windows自動起動

**必須要件:**
- Windows起動時に自動的にBeardGuardが起動する
- 通常ウィンドウで起動し、ユーザーが「開始」ボタンを押すまで待機
- ユーザーがアプリ内で自動起動のON/OFFを切り替え可能

**非機能要件:**
- 設定が永続化される
- クロスプラットフォーム対応（将来macOS/Linuxでも動作）

## アーキテクチャ

### 変更するファイル

1. `beard-guard-desktop/main.js` - Electronメインプロセス
2. `beard-guard/app.js` - 監視ロジック
3. `beard-guard/index.html` - UI（自動起動の設定トグル追加）

### アプローチ

#### バックグラウンド監視

**選択したアプローチ: Page Visibility API対応 + backgroundThrottling無効化**

理由：
- 最もシンプルで既存コードへの影響が少ない
- Electronの標準設定だけで実現可能
- requestAnimationFrameの制限を解除できる

代替案（不採用）：
- setIntervalに切り替え：精度が低下、大幅な変更が必要
- Web Worker：MediaPipeが動作しない

#### Windows自動起動

**選択したアプローチ: Electron app.setLoginItemSettings() API**

理由：
- Electron標準APIで、コード数行で実装可能
- クロスプラットフォーム対応
- ユーザーがアプリ内で管理できる

代替案（不採用）：
- スタートアップフォルダ：Windows専用、手動操作が必要
- レジストリ登録：複雑で推奨されない

## コンポーネント詳細

### 1. バックグラウンド監視の実装

#### main.js の変更

```javascript
const win = new BrowserWindow({
  width: 720,
  height: 900,
  webPreferences: {
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    backgroundThrottling: false,  // ← 追加
  },
});
```

**効果:**
- バックグラウンドでもJavaScript実行が制限されない
- requestAnimationFrameが継続して呼ばれる
- MediaPipe処理が停止しない

#### app.js の変更

**追加する処理:**
- Page Visibility APIの監視（オプション）
- バックグラウンド状態の検知と記録

**変更しない処理:**
- detectLoop()の実装
- MediaPipeの処理
- アラームの鳴動

### 2. Windows自動起動の実装

#### main.js の変更

**IPC通信のセットアップ:**
```javascript
const { ipcMain } = require('electron');

// レンダラープロセスから設定を受け取る
ipcMain.on('set-auto-start', (event, enabled) => {
  app.setLoginItemSettings({
    openAtLogin: enabled,
    openAsHidden: false  // 通常ウィンドウで起動
  });
});
```

**起動時の設定読み込み:**
```javascript
app.whenReady().then(() => {
  createWindow();

  // 起動時に現在の設定を確認（オプション）
  const settings = app.getLoginItemSettings();
  console.log('Auto-start:', settings.openAtLogin);
});
```

#### app.js の変更

**LocalStorageでの設定保存:**
```javascript
const AUTO_START_KEY = 'beard-guard-auto-start';

// 起動時に設定を読み込み
const autoStartEnabled = localStorage.getItem(AUTO_START_KEY) === 'true';
autoStartCheckbox.checked = autoStartEnabled;

// チェックボックスの変更を監視
autoStartCheckbox.addEventListener('change', () => {
  const enabled = autoStartCheckbox.checked;
  localStorage.setItem(AUTO_START_KEY, String(enabled));

  // メインプロセスに通知
  window.electron.ipcRenderer.send('set-auto-start', enabled);
});
```

**preload.js の追加（必要な場合）:**
contextIsolationが有効なため、ipcRendererへの安全なアクセスが必要。

```javascript
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  ipcRenderer: {
    send: (channel, data) => {
      const validChannels = ['set-auto-start'];
      if (validChannels.includes(channel)) {
        ipcRenderer.send(channel, data);
      }
    }
  }
});
```

main.jsでpreload.jsを読み込む：
```javascript
webPreferences: {
  contextIsolation: true,
  nodeIntegration: false,
  webSecurity: true,
  backgroundThrottling: false,
  preload: path.join(__dirname, 'preload.js')  // ← 追加
}
```

#### index.html の変更

**UIの追加:**
```html
<div class="mesh-toggle-section">
  <label>
    <input type="checkbox" id="mesh-toggle" checked>
    メッシュトラッカー表示
  </label>
</div>
<div class="auto-start-section">  <!-- 新規追加 -->
  <label>
    <input type="checkbox" id="auto-start-toggle">
    Windows起動時に自動起動
  </label>
</div>
```

## データフロー

### バックグラウンド監視

```
ユーザーが「開始」ボタンをクリック
  ↓
detectLoop() 開始（requestAnimationFrame）
  ↓
ウィンドウが最小化 or 裏に隠れる
  ↓
Page Visibility API: document.hidden = true
  ↓
backgroundThrottling: false により制限なし
  ↓
detectLoop() 継続実行（MediaPipe処理継続）
  ↓
手が顔に近づく検知
  ↓
アラーム鳴動 + ログ記録（ウィンドウは前面に出さない）
```

### 自動起動設定

```
アプリ起動（初回 or 設定変更時）
  ↓
UI: 「自動起動」チェックボックス表示
  ↓
LocalStorageから設定を読み込み
  ↓
チェックボックスの状態を復元
  ↓
ユーザーがチェックボックスを変更
  ↓
LocalStorageに保存: autoStart = true/false
  ↓
IPC通信でメインプロセスに通知
  ↓
app.setLoginItemSettings({ openAtLogin: true/false })
  ↓
Windowsレジストリに登録/解除
  ↓
次回Windows起動時に自動起動 or しない
```

## エラーハンドリング

### バックグラウンド監視

**最小限の対応:**
- カメラストリーム監視：実装しない（問題が起きたら後で対応）
- MediaPipe処理エラー：既存のtry-catchで対応（コンソールログのみ）

**将来の拡張（必要に応じて）:**
- カメラストリームの状態監視
- 自動再接続機能

### 自動起動設定

**想定されるエラー:**
- `app.setLoginItemSettings()` が失敗する
- IPC通信が失敗する

**対処:**
```javascript
ipcMain.on('set-auto-start', (event, enabled) => {
  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      openAsHidden: false
    });
    event.reply('set-auto-start-result', { success: true });
  } catch (error) {
    console.error('Failed to set auto-start:', error);
    event.reply('set-auto-start-result', {
      success: false,
      error: error.message
    });
  }
});
```

レンダラー側：
```javascript
window.electron.ipcRenderer.on('set-auto-start-result', (result) => {
  if (!result.success) {
    alert('自動起動の設定に失敗しました: ' + result.error);
    // チェックボックスを元に戻す
    autoStartCheckbox.checked = !autoStartCheckbox.checked;
    localStorage.setItem(AUTO_START_KEY, String(autoStartCheckbox.checked));
  }
});
```

## UI変更

### 新しいUI要素

**設定セクション（index.html）:**
```
┌─────────────────────────────────┐
│ 感度              [====|====] 0.08│
│ □ メッシュトラッカー表示        │
│ □ Windows起動時に自動起動  ← 新規 │
└─────────────────────────────────┘
```

**CSS（styles.css）:**
```css
.auto-start-section {
  margin-top: 10px;
  padding: 10px;
  background: #f8f9fa;
  border-radius: 4px;
}
```

### ステータス表示

**変更なし:**
- 既存のステータス表示を維持
- バックグラウンドでも「監視中」のまま

**オプション（将来の拡張）:**
- 「監視中（バックグラウンド）」と表示

### 既存機能への影響

**変更なし:**
- カメラ選択
- 感度調整
- メッシュ表示
- 検知履歴
- アラーム音
- その他の既存機能

## テスト戦略

### バックグラウンド監視のテスト

**手動テスト項目:**
1. アプリ起動 → 「開始」ボタン → 正常に監視開始
2. ウィンドウを最小化 → 手を顔に近づける → アラームが鳴る
3. 他のアプリを前面に表示 → 手を顔に近づける → アラームが鳴る
4. タスクマネージャーでCPU使用率を確認（16%程度を維持）
5. 検知ログが正常に記録される

**成功基準:**
- バックグラウンドでも監視が継続される
- アラームが正常に鳴動する
- CPU使用率が極端に上がらない（±2%以内）
- 検知精度が維持される

### Windows自動起動のテスト

**手動テスト項目:**
1. アプリ内で「自動起動」チェックボックスをON → 設定が保存される
2. アプリを再起動 → チェックボックスがONのまま
3. Windowsを再起動 → BeardGuardが自動起動する
4. 起動直後は「開始」ボタン待機状態
5. アプリ内で「自動起動」チェックボックスをOFF → 設定が解除される
6. Windowsを再起動 → BeardGuardが自動起動**しない**

**成功基準:**
- チェックボックスの状態が永続化される
- Windows起動時に設定通りに動作する
- 通常ウィンドウで起動する
- 「開始」ボタンを押すまで監視が開始されない

### エラーケースのテスト

**テスト項目:**
1. 権限不足で自動起動設定が失敗する場合
2. IPC通信が失敗する場合

**期待される動作:**
- エラーメッセージが表示される
- チェックボックスが元の状態に戻る
- コンソールにエラーログが出力される

## 実装の優先順位

### Phase 1: バックグラウンド監視（優先度: 高）
1. main.jsに`backgroundThrottling: false`を追加
2. 動作確認（最小化、他アプリの裏でテスト）

### Phase 2: Windows自動起動（優先度: 高）
1. preload.jsの作成
2. main.jsにIPC通信を追加
3. index.htmlにチェックボックスを追加
4. app.jsに設定保存ロジックを追加
5. 動作確認（Windows再起動テスト）

### Phase 3: エラーハンドリング（優先度: 中）
1. 自動起動設定のエラー処理を実装
2. エラーケースのテスト

### Phase 4: クリーンアップ（優先度: 低）
1. パフォーマンスログの削除（ENABLE_PERF_LOGGING = false）
2. デバッグコードの削除
3. コードレビュー

## セキュリティ考慮事項

### IPC通信のセキュリティ

**contextBridgeの使用:**
- contextIsolationが有効なため、preload.jsでcontextBridgeを使用
- 許可されたチャンネルのみIPC通信を許可

**検証:**
```javascript
const validChannels = ['set-auto-start'];
if (validChannels.includes(channel)) {
  ipcRenderer.send(channel, data);
}
```

### LocalStorageのセキュリティ

**現状:**
- 機密情報は保存しない（boolean値のみ）
- XSS対策は不要（ElectronアプリでローカルHTML）

## パフォーマンス影響

### バックグラウンド監視

**予想される影響:**
- CPU使用率：変化なし（16%程度を維持）
- メモリ使用量：変化なし
- バッテリー消費：最小化時も同じ処理を継続するため変化なし

**理由:**
- 元々60fps相当の処理を実行している
- backgroundThrottlingを無効化しても処理量は同じ

### 自動起動

**予想される影響:**
- 起動時間：+0.1秒程度（IPC通信のオーバーヘッド）
- CPU使用率：変化なし
- メモリ使用量：+1MB程度（preload.jsの読み込み）

## 関連Issue

- GitHub Issue #32: https://github.com/KosukeHirai/superpowers-test/issues/32

## 将来の拡張

### バックグラウンド監視

- ウィンドウを前面に表示するオプション
- バックグラウンド状態の視覚的表示
- 通知機能の追加（システム通知）

### 自動起動

- 最小化状態で起動するオプション
- システムトレイ常駐機能
- macOS/Linux対応の確認

## 承認

- 設計者: Claude (Sonnet 4.5)
- レビュー者: KosukeHirai
- 承認日: 2025-03-27
