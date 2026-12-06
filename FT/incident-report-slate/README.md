# Slate v2.14-slate-r1（FT 修正候選）

指定基底：AIArchLab/works commit 77dbc72173aeab8f4c867a94e477a7c92a2ce3b7，review-incident-report-v2/。
本候選保持頁尾 v2.14，以本文件及固定 commit 辨識，不宣稱已正式驗收。

## 保留基底修正
- 第二項、第四項、第五項 C 線精確驗證。
- 變異範圍驗證及零案例失敗。
- 中英文受阻線名不重複。

## 本次增補
- markStale 在腳本為空、紀錄表或簽呈仍存在時，也會清空舊稿。
- 新增中英文 input/change 共8項部分輸出回歸檢查。
- C 線第二項及第五項不僅核對尾綴：從第一個 C 線標記開始核對整段，拒絕在正確句前插入矛盾句後仍保留正確尾綴的情況。
- 原141個變異編號保留；新增142–145，覆蓋第二項、第五項中英文插入矛盾句。

## 本次實跑證據
- 完整基準：593 passed, 0 failed，見slate-baseline-results.txt。
- 新增142–145各完整跑完：4個均被2項斷言攔下，0崩潰、0存活。
- 未全量重跑145個變異；未在本候選重跑四時區；未執行真實瀏覽器E2E或重新查核法規。
- mutation-results-v2.14-submitted.txt及acceptance-cases.md歷輪紀錄是基底提交證據，不是本次重跑成果。

## 執行
```sh
node test-harness.js index.html
MUT_FROM=142 MUT_TO=145 node test-harness.js index.html --mutate
```

本目錄為works/FT/incident-report-slate/。原送審分支未修改。待獨立覆審。
