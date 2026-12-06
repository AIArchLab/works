# Slate：v2.13 審查後修正候選（FT）

基底為 Instinct 送審的 AIArchLab/works commit ae623f4a206fd41e50e9adf664e2237cf63815b8，review-incident-report-v2/。
本候選識別為 v2.13-slate-r1；程式頁尾仍保留 v2.13，不混稱已核准的新正式版本。

## 修正
- C 線第四項的獨立常數改為 trim 後整行完全相等，完整矩陣與部分阻擋檢查均拒絕額外矛盾句。
- MUT_FROM/MUT_TO 必須為整數且 1 <= FROM <= TO <= 135；錯誤立即退出碼 2，不啟動基準或變異，避免零案例假成功。
- B 線被擋時，插入模板前移除重複線名前綴，中英文不再印兩次。
- 同時保留 Slate 的部分輸出失效修正：沒有電話腳本時，編輯仍清除紀錄表與簽呈。

## 本次實測
- Asia/Taipei、UTC、America/Los_Angeles、Pacific/Auckland 各 591 passed, 0 failed。
- 矛盾附加句變異（中英文同時植入）完整跑完，被 2 項斷言攔下；基準也重新通過。
- 6 個無效範圍（包含 Pie 的 135..146）均以退出碼 2 拒絕。
- 新增雙語 B 線重複名稱與部分輸出失效回歸測試。
- 135 個變異尚未全量重跑；不宣稱全數攔下。
- 沒有真實瀏覽器 E2E 或本次法規重新查核。

## 執行
```sh
node test-harness.js index.html
MUT_FROM=1 MUT_TO=1 node test-harness.js index.html --mutate
```
新變異插在第 1 號，基底原有 134 個變異編號順延 1 號；不能將不同版本的編號直接當作同一案例。

## 證據
repair-*.txt 是本候選實跑紀錄。
mutation-results-v2.13-submitted.txt 是基底提交的歷史紀錄，不是本次全量重跑成果。
acceptance-cases.md 的歷輪紀錄也不等於本次驗收。

狀態：FT 修正完成、待 Pie 覆審，不代表驗收通過。
