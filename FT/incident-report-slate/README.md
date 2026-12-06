# Slate：資安事件通報草稿產生器 v2.12 修正版

來源：AIArchLab/works，commit 6a083257bf162bfad46e2efbd596aa96a0fe31b7，review-incident-report-v2。

## 本次修正
1. 變異矩陣不抽樣、不因第一個失敗提前結束。
2. 隔離性案例精確斷言為 1554；原文件的 1596 多計 42 個被略過的矛盾基底。
3. C 線簽呈結論使用獨立的中英文預期全文，不再只與同一程式的輸出互相比較；增加結論反向變異。
4. A 線被擋而沒有電話腳本時，編輯欄位仍清除舊紀錄表及簽呈；新增雙語回歸測試。

## 實際驗證
- 最終基準：591 passed, 0 failed；執行完整矩陣。
- C 線反向變異：1 個執行、1 個被斷言抓到、0 崩潰。
- 126 個變異的整套重跑尚未完成。歷史 v2.11 結果不是本版證明。
- 本次沒有重跑四時區，也沒有真實瀏覽器端到端驗收。
- 未重新查核法規、電話及假日資料；本次是程式與測試缺口修補。

## 使用
直接開啟 index.html。
Node.js 驗證：
```sh
node test-harness.js index.html
node test-harness.js index.html --mutate
```
指定變異範圍可用 MUT_FROM、MUT_TO；MUT_NOBASE=1 會略過該批基準，僅適用已另行跑過基準時。

## 交付範圍
本修正版另存於 AIArchLab/incident-report-slate，供獨立審查。原始碼來源與歷史紀錄保留，不代表本版已通過獨立驗收。
