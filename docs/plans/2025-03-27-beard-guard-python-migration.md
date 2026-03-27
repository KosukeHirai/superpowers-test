# BeardGuard Python移行案

## 背景

現在のElectron + WebAssembly版では、CPU使用率が16%程度で頭打ち。
パフォーマンス測定の結果、処理時間は81%削減できたが、ElectronとWebAssemblyのオーバーヘッドが残っている。

## 提案：Python + ネイティブMediaPipeへの移行

### 期待される効果

- **CPU使用率**: 16% → 3-8%程度
- **GPU活用**: 自動でGPUを使用（利用可能な場合）
- **コードの簡素化**: JavaScriptより短く明快

### アーキテクチャ

```
Python
  ├─ MediaPipe (ネイティブライブラリ)
  │   └─ GPU/CPU自動選択
  ├─ OpenCV (カメラ入力)
  └─ tkinter or PyQt (デスクトップUI)
```

### 必要な作業

1. Python環境のセットアップ（Windows）
2. 依存ライブラリのインストール
   - mediapipe
   - opencv-python
   - numpy
3. コアロジックの移植
   - カメラ入力
   - 手・顔検出
   - 近接判定
   - アラーム
4. デスクトップUIの実装
5. Windows自動起動の設定

### 工数見積もり

- **開発**: 2-3時間
- **テスト**: 1時間
- **合計**: 3-4時間

### 優先度

- 現状のElectron版が十分に動作しているため、**優先度: 中**
- より軽量化が必要になったら実施

## 関連ドキュメント

- [パフォーマンス最適化の記録](2025-03-27-beard-guard-performance-optimization.md)

## ステータス

- [ ] 要件定義
- [ ] 設計
- [ ] 実装
- [ ] テスト
- [ ] デプロイ
