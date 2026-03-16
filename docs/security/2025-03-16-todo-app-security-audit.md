# ToDo アプリ セキュリティ監査レポート

**監査日**: 2025-03-16  
**対象**: `todo/app.js`, `todo/index.html`, `todo/styles.css`

---

## 1. 監査サマリ

| 重要度 | 件数 |
|--------|------|
| 高     | 1    |
| 中     | 3    |
| 低     | 3    |
| **合計** | **7** |

---

## 2. 発見事項の詳細

### 2.1 【高】XSS: `task.id` のエスケープ漏れ

**場所**: `app.js` 102–108 行目

**問題**: `innerHTML` でレンダリングする際、`task.text` は `escapeHtml()` でエスケープされているが、`task.id` はエスケープされていない。

```javascript
// 現状（脆弱）
li.innerHTML = `
  ...
  <input type="text" class="task-edit-input" value="${escapeHtml(task.text)}" data-id="${task.id}">
  ...
`;
```

`task.id` は `localStorage` 由来のため、改ざんされたデータを読み込むと、`data-id` 属性内で属性の境界を超えて XSS が発生する可能性がある。

**攻撃例**: `localStorage` に `id: '" onmouseover="alert(document.domain)" '` のようなデータを仕込むと、属性の境界を破ってスクリプト実行につながる。

**推奨対策**:
- `data-id` に挿入する値も `escapeHtml(task.id)` でエスケープする。
- または `li.dataset.id = task.id` のように DOM API で設定し、`innerHTML` には `task.id` を含めない。

---

### 2.2 【中】localStorage 読み込み時の型検証不足

**場所**: `app.js` 8–16 行目

**問題**: `JSON.parse(raw)` の結果が配列であることを検証していない。不正な JSON や想定外の型の場合、`tasks.map(normalizeTask)` で例外が発生する。また、`normalizeTask` に `null` や非オブジェクトが渡ると `t.id` 参照で例外になる。

```javascript
// 現状
const tasks = JSON.parse(raw);
return tasks.map(normalizeTask);
```

**推奨対策**:

```javascript
const tasks = JSON.parse(raw);
if (!Array.isArray(tasks)) return [];
return tasks
  .filter(t => t != null && typeof t === 'object')
  .map(normalizeTask);
```

---

### 2.3 【中】localStorage 容量チェックの欠如

**場所**: `app.js` 29–36 行目

**問題**: `localStorage.setItem` の前に容量を確認していない。5〜10MB を超えると `QuotaExceededError` が発生し、`catch` で汎用メッセージを表示するのみで、ユーザーに具体的な対処が伝わりにくい。

**推奨対策**:
- 保存前にタスク数を制限する（例: 最大 500 件）。
- 保存失敗時に「タスク数が多すぎる可能性があります」など、より具体的なメッセージを表示する。
- 必要に応じて、保存前に `JSON.stringify` の長さをチェックし、閾値を超える場合は古いタスクを削除するなどのフォールバックを検討する。

---

### 2.4 【中】querySelector への未エスケープ ID の使用

**場所**: `app.js` 130, 155 行目

**問題**: `editingTaskId` をそのまま `querySelector` の属性セレクタに渡している。ID に `"` や `]` などが含まれると、セレクタが不正になり、意図しない要素の選択やエラーにつながる。

```javascript
document.querySelector(`.task-edit-input[data-id="${editingTaskId}"]`);
```

**推奨対策**:
- 属性値内の `\` と `"` をエスケープする。
- または、編集対象の要素参照を変数に保持し、`querySelector` を使わない方法に変更する。

---

### 2.5 【低】クリックジャッキング対策の欠如

**場所**: `index.html`

**問題**: `X-Frame-Options` や CSP の `frame-ancestors` が未設定のため、他サイトの iframe に埋め込まれる可能性がある。ToDo アプリでは機密性の高い操作は少ないが、悪意あるサイトに埋め込まれた場合のリスクは存在する。

**推奨対策**:
- サーバーで `X-Frame-Options: DENY` または `SAMEORIGIN` を設定する。
- または HTML に `<meta http-equiv="X-Frame-Options" content="DENY">` を追加する（サーバー設定が優先されるため、可能ならサーバー側で設定する）。

---

### 2.6 【低】`formatDisplayDate` の不正日付処理

**場所**: `app.js` 147–150 行目

**問題**: `task.dueDate` が不正な形式の場合、`new Date(iso + 'T00:00:00')` が Invalid Date になり、`getMonth()` / `getDate()` が `NaN` を返す。結果として「NaN/NaN」が表示される。

**推奨対策**:
- 日付の妥当性をチェックする（例: `!isNaN(d.getTime())`）。
- 不正な場合は空文字や「期限なし」などのフォールバックを返す。

---

### 2.7 【低】エラーメッセージの情報量

**場所**: `app.js` 33 行目

**問題**: `alert` のメッセージは一般的な内容で、具体的な情報漏洩は見られない。ただし、将来的に `catch (e)` で `e.message` などを表示する変更をすると、内部情報が漏れる可能性がある。

**推奨対策**:
- エラーハンドリングでは、スタックトレースや内部エラーメッセージをユーザーに表示しない。
- ログ出力が必要な場合は、本番環境ではログレベルや出力先を制御する。

---

## 3. 良好な実装

- **escapeHtml**: `textContent` を用いた適切な HTML エスケープが実装されている（174–178 行目）。
- **task.text**: `innerHTML` に挿入する際、`escapeHtml(task.text)` でエスケープされている。
- **priority**: `['high','medium','low']` に限定されており、インジェクションの余地が小さい。
- **入力制限**: `maxlength="200"` による長さ制限が設定されている。
- **ID 生成**: `crypto.randomUUID()` による予測困難な ID 生成が行われている。

---

## 4. 優先対応一覧

| 優先度 | 項目                         | 対応内容 |
|--------|------------------------------|----------|
| 1      | task.id の XSS 対策          | `data-id` に `escapeHtml(task.id)` を適用する |
| 2      | localStorage 型検証          | 配列チェックと `normalizeTask` 前のフィルタを追加する |
| 3      | querySelector のエスケープ   | ID のエスケープまたは DOM 参照の保持に変更する |
| 4      | localStorage 容量対策       | タスク数制限や事前チェックを検討する |

---

## 5. 参考

- [OWASP XSS Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [MDN: Using the Web Storage API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API)
